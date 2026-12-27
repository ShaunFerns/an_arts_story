#!/usr/bin/env python3
"""Build a versioned, chunked OSM snapshot. The existing Rathdown origin never moves."""
import argparse, json, math, time, urllib.request, urllib.parse, pathlib, collections
P=pathlib.Path
TILE=256
BOUNDS=(-768,-2048,2304,1024) # east/north metres relative to Rathdown
def centroid(coords): return [sum(p[i] for p in coords)/len(coords) for i in (0,1)]
def tile(p): return f"{math.floor(p[0]/TILE)}_{math.floor(p[1]/TILE)}"
def build(raw, anchor, dest):
    dest.mkdir(parents=True,exist_ok=True)
    lo,la=anchor['lon'],anchor['lat']; c=math.cos(math.radians(la))
    def xy(p): return [round((p['lon']-lo)*111195*c,2),round((p['lat']-la)*111195,2)]
    features=[]; stops=[]; trams=[]; landmarks={}
    for e in raw['elements']:
        t=e.get('tags',{}); name=t.get('name',''); eid=f"{e['type']}/{e['id']}"
        if e['type']=='node':
            p=xy(e)
            if (t.get('railway')=='tram_stop' or (t.get('public_transport') in ('platform','stop_position') and t.get('tram')=='yes')) and name:
                stops.append({'id':eid,'name':name,'position':p})
            if name and any(w in name.lower() for w in ('linenhall','bolton street','aungier street')) and (t.get('amenity') in ('university','college') or t.get('building')):
                landmarks[name]={'name':name,'position':p,'id':eid}
            continue
        coords=[xy(p) for p in e.get('geometry',[]) if 'lat' in p]
        if len(coords)<2: continue
        if eid in ('way/294345896','way/32866856','way/491225681'):
            landmark_name={'way/294345896':'Linenhall','way/32866856':'Bolton Street','way/491225681':'Aungier Street'}[eid]
            landmarks[landmark_name]={'name':landmark_name,'position':centroid(coords),'id':eid}
        closed=coords[0]==coords[-1]
        if t.get('building') and closed: kind='building'
        elif t.get('highway'): kind='road'
        elif t.get('railway')=='tram': kind='tram'
        elif t.get('waterway')=='river' or (closed and (t.get('natural')=='water' or t.get('waterway')=='riverbank')): kind='water'
        elif t.get('barrier') in ('wall','fence','hedge','retaining_wall'): kind='barrier'
        elif closed and (t.get('landuse') in ('grass','forest','meadow','recreation_ground') or t.get('leisure') in ('park','garden','pitch') or t.get('natural') in ('wood','grassland')): kind='land'
        else: continue
        if t.get('tunnel') not in (None,'no') or t.get('covered')=='yes': continue
        tags={k:t[k] for k in ('building','height','building:levels','highway','surface','bridge','layer','barrier','width','natural','waterway','landuse','leisure','name','railway','access','bicycle','area','oneway') if k in t}
        f={'id':eid,'kind':kind,'name':name,'coords':coords,'tags':tags};features.append(f)
        if kind=='tram': trams.append(coords)
        if kind=='building' and name and any(w in name.lower() for w in ('linenhall','bolton street','aungier street')):
            landmarks[name]={'name':name,'position':centroid(coords),'id':eid}
    # Long lines are split into segments. Polygon ownership is centroid based;
    # every touched tile references the owner, so boundary geometry cannot disappear.
    chunks=collections.defaultdict(list); owners=collections.defaultdict(set)
    for f in features:
        parts=[f]
        if f['kind'] in ('road','tram','barrier','water') and f['coords'][0]!=f['coords'][-1]:
            parts=[dict(f,id=f"{f['id']}:{i}",sourceId=f['id'],coords=[a,b]) for i,(a,b) in enumerate(zip(f['coords'],f['coords'][1:]))]
        for q in parts:
            p=q['coords']; key=tile(centroid(p)); chunks[key].append(q)
            for x in range(math.floor(min(v[0] for v in p)/TILE),math.floor(max(v[0] for v in p)/TILE)+1):
                for n in range(math.floor(min(v[1] for v in p)/TILE),math.floor(max(v[1] for v in p)/TILE)+1):
                    owners[f'{x}_{n}'].add(key)
    counts=collections.Counter(f['kind'] for f in features)
    if counts['building']<500 or counts['road']<200 or not trams: raise RuntimeError(f'Incomplete city extract: {counts}')
    for k,fs in chunks.items(): (dest/f'{k}.json').write_text(json.dumps(fs,separators=(',',':')))
    manifest={'version':1,'anchor':anchor,'bounds':BOUNDS,'tileSize':TILE,'source':'OpenStreetMap contributors (ODbL 1.0)','sourceUrl':'https://www.openstreetmap.org/copyright','snapshotAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'counts':dict(counts),'chunks':sorted(chunks),'owners':{k:sorted(v) for k,v in owners.items()},'stops':stops,'trams':trams,'landmarks':list(landmarks.values())}
    (dest/'manifest.json').write_text(json.dumps(manifest,separators=(',',':')))
    print('City snapshot:',counts,'chunks',len(chunks),'stops',len(stops),'landmarks',list(landmarks))
def main():
    a=argparse.ArgumentParser();a.add_argument('--raw',type=P);a.add_argument('--core',type=P,default=P('geo/data.json'));a.add_argument('--out',type=P,default=P('geo/city-data'));args=a.parse_args()
    anchor=json.loads(args.core.read_text())['anchor']
    if anchor['id']!='way/310375422': raise RuntimeError('Unexpected Rathdown anchor')
    x0,n0,x1,n1=BOUNDS; la,lo=anchor['lat'],anchor['lon']; c=math.cos(math.radians(la))
    box=f'{la+n0/111195},{lo+x0/(111195*c)},{la+n1/111195},{lo+x1/(111195*c)}'
    query=f'''[out:json][timeout:180];(way["building"]({box});way["highway"]({box});way["railway"="tram"]({box});way["barrier"]({box});way["natural"="water"]({box});way["waterway"~"river|riverbank"]({box});way["landuse"]({box});way["leisure"]({box});way["natural"~"wood|grassland"]({box});node["railway"="tram_stop"]({box});node["amenity"~"university|college"]({box});node["public_transport"]["tram"="yes"]({box});way(id:294345896,32866856,491225681););out geom;'''
    if args.raw: raw=json.loads(args.raw.read_text())
    else:
        errors=[]
        for url in ('https://overpass-api.de/api/interpreter','https://overpass.kumi.systems/api/interpreter','https://overpass.private.coffee/api/interpreter'):
            try:
                req=urllib.request.Request(url, data=urllib.parse.urlencode({'data':query}).encode(),headers={'User-Agent':'AnArtsStory-city-preview/1.0 (github.com/ShaunFerns/an_arts_story)'})
                with urllib.request.urlopen(req,timeout=210) as response: raw=json.load(response)
                if raw.get('remark') or not raw.get('elements'): raise RuntimeError(raw.get('remark','Empty extract'))
                break
            except Exception as e: errors.append(str(e)); print(url,e,flush=True)
        else: raise RuntimeError('Could not obtain OSM data: '+'; '.join(errors))
    build(raw,anchor,args.out)
if __name__=='__main__':main()

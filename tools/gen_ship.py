# Generates the original "tail-sitter rocket" ship layout in Tal's ship-map.json format.
import json, sys
W, H = 960, 1680
def mx(p): return [W - p[0], p[1]]
def mirror(points): return [mx(p) for p in reversed(points)]
def room(id, name, pts, label): return {"id": id, "name": name, "label": {"x": label[0], "y": label[1]}, "points": pts}
def door(a, b, x, y, w, h): return {"between": [a, b], "x": x, "y": y, "w": w, "h": h}
def mdoor(a, b, x, y, w, h): return door(a, b, W - x - w, y, w, h)

L = {  # left-side rooms; the right side mirrors them
 "A": [[300,270],[440,270],[440,440],[250,440],[250,330]],
 "B": [[230,460],[440,460],[440,640],[200,640],[200,500]],
 "D": [[230,960],[440,960],[440,1130],[200,1130],[200,990]],
 "E": [[200,1150],[440,1150],[440,1320],[200,1320]],
 "ENG": [[190,1350],[340,1350],[340,1520],[250,1560],[190,1520]],
}
rooms = [
 room("bridge","BRIDGE",[[480,70],[580,170],[580,240],[380,240],[380,170]],(480,205)),
 room("lookout","LOOKOUT",L["A"],(345,400)),
 room("chart-room","CHART ROOM",mirror(L["A"]),(615,400)),
 room("sick-bay","SICK BAY",L["B"],(320,600)),
 room("hydroponics","HYDROPONICS",mirror(L["B"]),(640,600)),
 room("commons","COMMONS",[[380,660],[580,660],[650,730],[650,870],[580,940],[380,940],[310,870],[310,730]],(480,900)),
 room("cargo-hold","CARGO HOLD",L["D"],(320,1095)),
 room("watch-room","WATCH ROOM",mirror(L["D"]),(640,1095)),
 room("power-bay","POWER BAY",L["E"],(320,1285)),
 room("signal-deck","SIGNAL DECK",mirror(L["E"]),(640,1285)),
 room("fusion-core","FUSION CORE",[[400,1350],[560,1350],[600,1390],[600,1500],[560,1540],[400,1540],[360,1500],[360,1390]],(480,1505)),
 room("port-thruster","PORT THRUSTER",L["ENG"],(265,1490)),
 room("starboard-thruster","STARBOARD THRUSTER",mirror(L["ENG"]),(695,1490)),
]
corridors = [
 {"id":"spine-upper","points":[[450,250],[510,250],[510,650],[450,650]]},
 {"id":"spine-lower","points":[[450,950],[510,950],[510,1340],[450,1340]]},
]
doors = [
 door("bridge","spine-upper",460,236,40,18),
 door("commons","spine-upper",460,646,40,18),
 door("commons","spine-lower",460,936,40,18),
 door("fusion-core","spine-lower",460,1336,40,18),
]
for a,b,sp,y in [("lookout","chart-room","spine-upper",335),("sick-bay","hydroponics","spine-upper",530),
                 ("cargo-hold","watch-room","spine-lower",1025),("power-bay","signal-deck","spine-lower",1215)]:
    doors += [door(a,sp,436,y,18,40), mdoor(b,sp,436,y,18,40)]
# side stairs: loops so the spine is not the only way
doors += [door("lookout","sick-bay",320,436,40,28), mdoor("chart-room","hydroponics",320,436,40,28),
          door("cargo-hold","power-bay",300,1126,40,28), mdoor("watch-room","signal-deck",300,1126,40,28),
          door("power-bay","port-thruster",245,1316,40,38), mdoor("signal-deck","starboard-thruster",245,1316,40,38),
          door("port-thruster","fusion-core",336,1425,28,40), mdoor("starboard-thruster","fusion-core",336,1425,28,40)]
# Large furniture of the ship art (public/ship/art/furniture.js) that players walk around.
obstacles = [{"id":i,"x":x,"y":y,"rx":rx,"ry":ry} for i,x,y,rx,ry in [
 ("table-1",405,790,34,26), ("table-2",555,790,34,26), ("commons-galley",417,672,31,9),
 ("lookout-sofa",358,281,28,8), ("chart-room-holo-table",565,318,14,14),
 ("sick-bay-pod-a",221,566,15,26), ("sick-bay-pod-b",405,620,25,14),
 ("cargo-hold-crates",389,978,37,12), ("cargo-hold-crates-b",231,1110,26,15), ("cargo-hold-barrels",404,1100,24,24),
 ("power-bay-generator",412,1300,16,10), ("signal-deck-dish",742,1300,14,14),
 ("fusion-core-reactor",410,1398,35,35),
 ("port-thruster-engine-a",217,1421,20,33), ("port-thruster-engine-b",307,1393,20,21),
 ("starboard-thruster-engine-a",743,1421,20,33), ("starboard-thruster-engine-b",653,1393,20,21)]]
st = [("bridge","Helm",480,105),("lookout","Telescope",275,345),("chart-room","Star charts",685,345),
      ("sick-bay","Bio scanner",225,515),("hydroponics","Water pump",735,515),("commons","Air filter",480,685),
      ("cargo-hold","Cargo hatch",225,1005),("watch-room","Camera console",735,1005),("power-bay","Breaker panel",225,1175),
      ("signal-deck","Antenna relay",735,1175),("fusion-core","Core regulator",480,1445),
      ("port-thruster","Fuel injectors",215,1375),("starboard-thruster","Thrust valve",745,1375)]
stations = [{"id":f"{r}-station","room":r,"name":n,"x":x,"y":y} for r,n,x,y in st]
right = [[480,25],[602,150],[602,238],[672,252],[728,322],[728,442],[778,492],[778,1338],[788,1338],[788,1530],[712,1578]]
hull = [right + [mx(p) for p in reversed(right[1:])]]
bell = [[215,1582],[315,1582],[340,1655],[190,1655]]
thrusters = [bell, mirror(bell), [[425,1582],[535,1582],[565,1655],[395,1655]]]
data = {"size":{"width":W,"height":H},"playerRadius":5,"spawn":{"room":"commons","x":480,"y":830},
        "layout":"Ground Control team, 27 Nov 2026: Tal's 13 rooms, names and stations, on our own floor plan (a tail-sitter rocket, nose up, decks along a central spine).",
        "rooms":rooms,"corridors":corridors,"doors":doors,"obstacles":obstacles,"stations":stations,"hull":hull,"thrusters":thrusters}
out = "{\n" + ",\n".join(
    f'  "{k}": ' + (json.dumps(v) if not isinstance(v, list) else "[\n" + ",\n".join("    " + json.dumps(i) for i in v) + "\n  ]")
    for k, v in data.items()) + "\n}\n"
json.loads(out); open(sys.argv[1], "w").write(out)

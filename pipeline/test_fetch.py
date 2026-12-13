from fetch import classify, commons_file, merge, rdf_value, wd_features

assert commons_file({"wikimedia_commons": "File:Bhangarh_Fort.jpg"}) == "Bhangarh Fort.jpg"
assert commons_file({"image": "https://commons.wikimedia.org/wiki/File:Old%20Mill.JPG"}) == "Old Mill.JPG"
assert commons_file({"wikimedia_commons": "Category:Bhangarh"}) is None
assert commons_file({"image": "https://example.com/photo.jpg"}) is None

assert classify({"abandoned:amenity": "hospital"}) == "hospital"
assert classify({"abandoned:railway": "rail"}) is None
assert classify({"historic": "ruins", "ruins:type": "fort"}) == "ruins (fort)"
assert classify({"building": "ruins"}) == "ruined building"
assert classify({"abandoned": "yes", "amenity": "cinema"}) == "cinema"
assert classify({"abandoned": "yes", "highway": "primary"}) is None
assert classify({"shop": "bakery"}) is None

assert rdf_value('"Bhangarh Fort"@en') == "Bhangarh Fort"
assert rdf_value('"26.1"^^<http://www.w3.org/2001/XMLSchema#decimal>') == "26.1"
assert rdf_value("<https://www.openstreetmap.org/node/1>") == "https://www.openstreetmap.org/node/1"
assert rdf_value("") is None
assert rdf_value('"Залишки \\"входу\\""@uk') == 'Залишки "входу"'
assert rdf_value('"भानगढ़"') == "भानगढ़"

row = lambda q, coord: {"item": "http://www.wikidata.org/entity/" + q, "coord": coord, "label": None,
                        "typeLabel": "ruins", "image": None, "article": None}
wd_out = wd_features([row("Q5", "Point(75.5 26.1)"), row("Q6", "<http://www.wikidata.org/entity/Q405> Point(1 2)")])
assert [w["wikidata_id"] for w in wd_out] == ["Q5"]  # Moon coordinates dropped

osm = [{"lat": 26.0, "lon": 75.0, "name": "Bhangarh Fort", "type": "ruins", "wikidata_id": None},
       {"lat": 10.0, "lon": 79.0, "name": None, "type": "ruins", "wikidata_id": "Q1"}]
wd = [{"lat": 26.003, "lon": 75.002, "name": "bhangarh fort", "wikidata_id": "Q2", "image": "img", "wikipedia": None},
      {"lat": 10.5, "lon": 79.5, "name": "Dhanushkodi", "wikidata_id": "Q1", "image": None, "wikipedia": "wp"},
      {"lat": 20.0, "lon": 80.0, "name": "Elsewhere", "wikidata_id": "Q3", "image": None, "wikipedia": None}]
out = merge(osm, wd)
assert len(out) == 3, out                      # name match + QID match folded, one new item kept
assert out[0]["image"] == "img" and out[0]["wikidata_id"] == "Q2"
assert out[1]["name"] == "Dhanushkodi" and out[1]["wikipedia"] == "wp"

from rules import clean_name, family, keep, FAMILIES
assert clean_name("Cultural heritage D-1-7335-0115 in Wolnzach", "deserted castle site") == "Deserted castle site in Wolnzach"
assert clean_name("123/45/A-678", "bunker") == "Bunker (123/45/A-678)"
assert clean_name("Wachturm Wp 3/12", "bunker") == "Wachturm Wp 3/12"
assert clean_name("Kolmanskop", "ghost town") == "Kolmanskop"
assert clean_name("पुरानो कोट", "ruins") == "पुरानो कोट"
assert clean_name("АБК", "factory") == "АБК"
assert FAMILIES[family("ghost town")] == "Ghost towns"
assert FAMILIES[family("ruins (castle)")] == "Forts & military"
assert FAMILIES[family("ruins (house)")] == "Ruins"
assert FAMILIES[family("station")] == "Transport"
assert FAMILIES[family("sports centre")] == "Buildings"   # "port" must not match inside "sports"
assert not keep({"type": "ruined building"}, family("ruined building"))
assert keep({"type": "hospital"}, family("hospital"))
print("ok")

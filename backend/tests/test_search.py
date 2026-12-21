from fastapi.testclient import TestClient

from .conftest import make_contact, make_deal, make_org


def search(c, text):
    r = c.get("/api/search", params={"q": text})
    assert r.status_code == 200, r.text
    return r.json()


def names(results, group):
    return [r["name"] for r in results[group]]


def test_it_finds_an_organization_a_contact_and_a_deal_in_any_case(empty):
    org = make_org(empty, "Northwind Traders")
    contact = make_contact(empty, org, "Nora", "Quinn")
    make_deal(empty, org, "Northern expansion")
    make_org(empty, "Unrelated")
    for text in ("north", "NORTH", "NoRtH"):
        results = search(empty, text)
        assert names(results, "organizations") == ["Northwind Traders"]
        assert names(results, "deals") == ["Northern expansion"]
        assert results["deals"][0]["organization_name"] == "Northwind Traders"
    assert search(empty, "nora")["contacts"] == [
        {"id": contact, "name": "Nora Quinn", "organization_name": "Northwind Traders"}
    ]


def test_a_contact_matches_on_first_name_last_name_or_the_two_together(empty):
    org = make_org(empty)
    contact = make_contact(empty, org, "Priya", "Raman")
    for text in ("priya", "RAMAN", "ya ra", "priya raman"):
        assert [r["id"] for r in search(empty, text)["contacts"]] == [contact], text
    assert search(empty, "raman priya")["contacts"] == []


def test_an_accented_name_is_found_in_any_case(empty):
    org = make_org(empty, "Éclair Études")
    make_contact(empty, org, "Zoë", "Ångström")
    assert names(search(empty, "éCLAIR"), "organizations") == ["Éclair Études"]
    assert names(search(empty, "ÅNGSTRÖM"), "contacts") == ["Zoë Ångström"]
    assert names(search(empty, "zoË"), "contacts") == ["Zoë Ångström"]


def test_results_are_grouped_and_ordered_by_name(empty):
    org = make_org(empty, "Beta match")
    make_org(empty, "alpha match")
    make_deal(empty, org, "Zed match")
    make_deal(empty, org, "Able match")
    results = search(empty, "match")
    assert names(results, "organizations") == ["alpha match", "Beta match"]
    assert names(results, "deals") == ["Able match", "Zed match"]
    assert results["contacts"] == []


def test_each_group_has_at_most_five_matches(empty):
    org = make_org(empty, "Many")
    for n in range(7):
        make_deal(empty, org, f"Deal {n}")
        make_contact(empty, org, f"Sam{n}", "Many")
        make_org(empty, f"Deal org {n}")
    results = search(empty, "deal")
    assert len(results["deals"]) == 5
    assert len(results["organizations"]) == 5
    assert len(search(empty, "many")["contacts"]) == 5


def test_percent_and_underscore_are_plain_characters(empty):
    org = make_org(empty, "100% Pure")
    make_org(empty, "1000 Pure")
    make_deal(empty, org, "a_b")
    make_deal(empty, org, "axb")
    assert names(search(empty, "100%"), "organizations") == ["100% Pure"]
    assert names(search(empty, "%"), "organizations") == ["100% Pure"]
    assert names(search(empty, "a_b"), "deals") == ["a_b"]
    assert names(search(empty, "_"), "deals") == ["a_b"]


def test_a_blank_search_gives_three_empty_lists(client):
    for text in ("", "   "):
        assert search(client, text) == {"organizations": [], "contacts": [], "deals": []}
    assert client.get("/api/search").json() == {"organizations": [], "contacts": [], "deals": []}


def test_it_works_on_the_sample_data(client):
    results = search(client, "northwind")
    assert "Northwind Logistics" in names(results, "organizations")


def test_it_needs_a_signed_in_user(app):
    assert TestClient(app).get("/api/search", params={"q": "a"}).status_code == 401

import pytest


def find_ticket(client, **match):
    for row in client.get("/api/tickets").json():
        if all((row[k] is None) if v is None else row[k] == v for k, v in match.items()):
            return row
    raise AssertionError(f"No sample ticket with {match}")


def timeline(client, number):
    return client.get(f"/api/tickets/{number}/timeline").json()


def test_timeline_is_oldest_first_and_starts_with_the_customer(client):
    ticket = find_ticket(client, status="Solved")
    events = timeline(client, ticket["number"])
    assert events[0]["kind"] == "customer_message"
    assert events[0]["author"] == {"id": ticket["contact"]["id"], "name": ticket["contact"]["name"], "type": "contact"}
    times = [e["created_at"] for e in events]
    assert times == sorted(times)
    kinds = {e["kind"] for e in events}
    assert {"reply", "status_change"} <= kinds
    change = next(e for e in events if e["kind"] == "status_change")
    assert change["old_value"] and change["new_value"]


def test_sample_data_has_notes_and_every_kind_of_change(client):
    kinds = set()
    for row in client.get("/api/tickets").json()[:60]:
        kinds |= {e["kind"] for e in timeline(client, row["number"])}
    assert kinds == {"customer_message", "reply", "note", "status_change", "priority_change", "assignee_change"}


def test_unknown_ticket_is_404(client):
    assert client.get("/api/tickets/99999/timeline").status_code == 404
    assert client.post("/api/tickets/99999/replies", json={"body": "Hi"}).status_code == 404
    assert client.patch("/api/tickets/99999", json={"status": "Open"}).status_code == 404


def test_first_reply_sets_first_answered_and_is_written_as_the_assignee(client):
    ticket = find_ticket(client, status="New", first_answered_at=None)
    if ticket["assignee"] is None:
        agent = client.get("/api/agents").json()[0]
        client.patch(f"/api/tickets/{ticket['number']}", json={"assignee_id": agent["id"]})
        ticket = client.get(f"/api/tickets/{ticket['number']}").json()

    note = client.post(f"/api/tickets/{ticket['number']}/notes", json={"body": "Checking the logs"})
    assert note.status_code == 201
    assert note.json()["first_answered_at"] is None

    reply = client.post(
        f"/api/tickets/{ticket['number']}/replies",
        json={"body": "  We're looking into it.  ", "status": "Waiting on customer"},
    ).json()
    assert reply["first_answered_at"] is not None
    assert reply["status"] == "Waiting on customer"
    assert reply["updated_at"] == reply["first_answered_at"]

    events = timeline(client, ticket["number"])
    note_event, reply_event, status_event = events[-3:]
    assert note_event["kind"] == "note" and note_event["author"]["id"] == ticket["assignee"]["id"]
    assert reply_event["kind"] == "reply" and reply_event["body"] == "We're looking into it."
    assert status_event == {**status_event, "kind": "status_change", "old_value": "New", "new_value": "Waiting on customer"}

    # A later reply keeps the first answer time.
    again = client.post(f"/api/tickets/{ticket['number']}/replies", json={"body": "Any news?"}).json()
    assert again["first_answered_at"] == reply["first_answered_at"]


def test_writing_on_an_unassigned_ticket_needs_a_writer_and_assigns_them(client):
    ticket = find_ticket(client, assignee=None)
    number = ticket["number"]
    assert client.post(f"/api/tickets/{number}/notes", json={"body": "Who has this?"}).status_code == 422

    agent = client.get("/api/agents").json()[1]
    result = client.post(f"/api/tickets/{number}/notes", json={"body": "I'll take it", "agent_id": agent["id"]})
    assert result.status_code == 201
    assert result.json()["assignee"]["id"] == agent["id"]
    assign, note = timeline(client, number)[-2:]
    assert assign["kind"] == "assignee_change"
    assert (assign["old_value"], assign["new_value"]) == ("Unassigned", agent["name"])
    assert note["author"]["name"] == agent["name"]

    other = client.get("/api/agents").json()[2]
    wrong = client.post(f"/api/tickets/{number}/notes", json={"body": "Me too", "agent_id": other["id"]})
    assert wrong.status_code == 422


def test_empty_messages_are_refused(client):
    number = find_ticket(client, status="Open")["number"]
    assert client.post(f"/api/tickets/{number}/replies", json={"body": "   "}).status_code == 422
    assert client.post(f"/api/tickets/{number}/customer-messages", json={"body": ""}).status_code == 422


def test_customer_answer_is_from_the_ticket_contact_and_can_reopen(client):
    ticket = find_ticket(client, status="Waiting on customer")
    number = ticket["number"]
    result = client.post(
        f"/api/tickets/{number}/customer-messages", json={"body": "That fixed it, thanks.", "status": "Open"}
    ).json()
    assert result["status"] == "Open"
    answer, change = timeline(client, number)[-2:]
    assert answer["kind"] == "customer_message"
    assert answer["author"]["name"] == ticket["contact"]["name"]
    assert change["kind"] == "status_change"


def test_change_status_priority_and_assignee(client):
    ticket = find_ticket(client, status="Open")
    number = ticket["number"]
    agents = client.get("/api/agents").json()
    new_agent = next(a for a in agents if not ticket["assignee"] or a["id"] != ticket["assignee"]["id"])
    new_priority = "Urgent" if ticket["priority"] != "Urgent" else "Low"

    result = client.patch(
        f"/api/tickets/{number}",
        json={"status": "Solved", "priority": new_priority, "assignee_id": new_agent["id"]},
    ).json()
    assert result["status"] == "Solved"
    assert result["priority"] == new_priority
    assert result["assignee"]["id"] == new_agent["id"]
    assert result["solved_at"] is not None

    assign, priority, status = timeline(client, number)[-3:]
    assert assign["kind"] == "assignee_change" and assign["new_value"] == new_agent["name"]
    assert priority["kind"] == "priority_change" and priority["new_value"] == new_priority
    assert status["kind"] == "status_change" and (status["old_value"], status["new_value"]) == ("Open", "Solved")
    assert status["author"]["id"] == new_agent["id"]

    # Reopening clears the solved time; unassigning shows "Unassigned".
    reopened = client.patch(f"/api/tickets/{number}", json={"status": "Open", "assignee_id": None}).json()
    assert reopened["solved_at"] is None
    assert reopened["assignee"] is None
    assert timeline(client, number)[-2]["new_value"] == "Unassigned"


def test_a_change_to_the_same_value_adds_nothing(client):
    ticket = find_ticket(client, status="Open")
    before = timeline(client, ticket["number"])
    result = client.patch(f"/api/tickets/{ticket['number']}", json={"status": "Open", "priority": ticket["priority"]})
    assert result.json()["updated_at"] == ticket["updated_at"]
    assert timeline(client, ticket["number"]) == before


@pytest.mark.parametrize("body", [{"status": "Closed"}, {"priority": "Huge"}, {"assignee_id": 9999}])
def test_bad_changes_are_refused(client, body):
    number = find_ticket(client, status="Open")["number"]
    assert client.patch(f"/api/tickets/{number}", json=body).status_code == 422


def test_changes_are_kept(client, engine):
    from fastapi.testclient import TestClient

    from app.main import create_app

    number = find_ticket(client, status="Open")["number"]
    client.post(f"/api/tickets/{number}/replies", json={"body": "Saved for good", "status": "Solved"})
    with TestClient(create_app(engine)) as restarted:
        assert restarted.get(f"/api/tickets/{number}").json()["status"] == "Solved"
        assert timeline(restarted, number)[-2]["body"] == "Saved for good"

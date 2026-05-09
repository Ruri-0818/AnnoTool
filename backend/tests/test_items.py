

def _create_dataset_with_items(client, data_type="text", count=2):
    """Helper to create a dataset with items."""
    resp = client.post("/datasets", json={"name": "ItemTest", "data_type": data_type})
    ds_id = resp.json()["data"]["id"]
    files = []
    for i in range(count):
        files.append(("files", (f"file{i}.txt", f"content{i}".encode(), "text/plain")))
    client.post(f"/datasets/{ds_id}/import", files=files)
    return ds_id


def test_get_item(client):
    ds_id = _create_dataset_with_items(client)
    resp = client.get(f"/datasets/{ds_id}/items")
    item_id = resp.json()["data"]["items"][0]["id"]

    response = client.get(f"/items/{item_id}")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["id"] == item_id
    assert data["dataset_id"] == ds_id


def test_get_item_not_found(client):
    response = client.get("/items/999")
    assert response.status_code == 404


def test_get_item_file(client):
    ds_id = _create_dataset_with_items(client)
    resp = client.get(f"/datasets/{ds_id}/items")
    item_id = resp.json()["data"]["items"][0]["id"]

    response = client.get(f"/items/{item_id}/file")
    assert response.status_code == 200


def test_list_items_with_status_filter(client):
    ds_id = _create_dataset_with_items(client, count=3)

    resp = client.get(f"/datasets/{ds_id}/items")
    items = resp.json()["data"]["items"]
    assert len(items) == 3

    # Filter by pending
    resp = client.get(f"/datasets/{ds_id}/items?status=pending")
    assert resp.json()["data"]["total"] == 3

    # Filter by annotated (should be 0)
    resp = client.get(f"/datasets/{ds_id}/items?status=annotated")
    assert resp.json()["data"]["total"] == 0

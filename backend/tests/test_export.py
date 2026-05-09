import json


def _setup_dataset_for_export(client):
    """Create dataset with labels, items, and annotations."""
    resp = client.post("/datasets", json={"name": "ExportTest", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    # Import items
    files = [
        ("files", ("img1.jpg", b"\xff\xd8\xff" + b"\x00" * 50, "image/jpeg")),
        ("files", ("img2.jpg", b"\xff\xd8\xff" + b"\x00" * 50, "image/jpeg")),
    ]
    client.post(f"/datasets/{ds_id}/import", files=files)

    # Create labels
    resp1 = client.post(
        f"/datasets/{ds_id}/labels", json={"name": "car", "color": "#FF0000"}
    )
    label1_id = resp1.json()["data"]["id"]
    resp2 = client.post(
        f"/datasets/{ds_id}/labels", json={"name": "person", "color": "#00FF00"}
    )
    label2_id = resp2.json()["data"]["id"]

    # Get items
    resp = client.get(f"/datasets/{ds_id}/items")
    items = resp.json()["data"]["items"]
    item1_id = items[0]["id"]
    item2_id = items[1]["id"]

    # Add annotations
    client.post(
        f"/items/{item1_id}/annotations",
        json={
            "label_id": label1_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 10, "y": 20, "width": 100, "height": 50},
        },
    )
    client.post(
        f"/items/{item1_id}/annotations",
        json={
            "label_id": label2_id,
            "annotation_type": "polygon",
            "shape_data": {"points": [[0, 0], [10, 0], [10, 10], [0, 10]]},
        },
    )
    client.post(
        f"/items/{item2_id}/annotations",
        json={
            "label_id": label1_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 30, "y": 40, "width": 80, "height": 60},
        },
    )

    return ds_id, item1_id, item2_id, label1_id, label2_id


def test_export_jsonl(client):
    ds_id, *_ = _setup_dataset_for_export(client)

    response = client.get(f"/datasets/{ds_id}/export?format=jsonl")
    assert response.status_code == 200

    lines = response.text.strip().split("\n")
    assert len(lines) == 2

    record1 = json.loads(lines[0])
    assert record1["id"] is not None
    assert record1["filename"] == "img1.jpg"
    assert len(record1["annotations"]) == 2


def test_export_csv(client):
    ds_id, *_ = _setup_dataset_for_export(client)

    response = client.get(f"/datasets/{ds_id}/export?format=csv")
    assert response.status_code == 200

    content = response.text
    lines = content.strip().split("\n")
    # Header + 3 annotation rows
    assert len(lines) >= 4
    assert "item_id" in lines[0]


def test_export_coco(client):
    ds_id, item1_id, item2_id, label1_id, label2_id = _setup_dataset_for_export(client)

    response = client.get(f"/datasets/{ds_id}/export?format=coco")
    assert response.status_code == 200

    coco = response.json()
    assert "images" in coco
    assert "annotations" in coco
    assert "categories" in coco
    assert len(coco["images"]) == 2
    assert len(coco["categories"]) == 2
    assert len(coco["annotations"]) == 3


def test_export_invalid_format(client):
    resp = client.post("/datasets", json={"name": "X", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    response = client.get(f"/datasets/{ds_id}/export?format=xml")
    assert response.status_code == 422


def test_labels_crud(client):
    resp = client.post("/datasets", json={"name": "LabelTest", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    # Create
    resp = client.post(
        f"/datasets/{ds_id}/labels", json={"name": "cat", "color": "#123456"}
    )
    assert resp.status_code == 201
    label_id = resp.json()["data"]["id"]
    assert resp.json()["data"]["name"] == "cat"

    # List
    resp = client.get(f"/datasets/{ds_id}/labels")
    assert len(resp.json()["data"]) == 1

    # Update
    resp = client.put(
        f"/datasets/{ds_id}/labels/{label_id}", json={"name": "kitty"}
    )
    assert resp.status_code == 200
    assert resp.json()["data"]["name"] == "kitty"

    # Duplicate name check
    client.post(f"/datasets/{ds_id}/labels", json={"name": "dog"})
    resp = client.put(
        f"/datasets/{ds_id}/labels/{label_id}", json={"name": "dog"}
    )
    assert resp.status_code == 409

    # Delete
    resp = client.delete(f"/datasets/{ds_id}/labels/{label_id}")
    assert resp.status_code == 200
    assert resp.json()["data"]["deleted"] is True

    # Verify gone (dog still exists)
    resp = client.get(f"/datasets/{ds_id}/labels")
    assert len(resp.json()["data"]) == 1
    assert resp.json()["data"][0]["name"] == "dog"

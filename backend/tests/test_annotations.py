def _setup_with_label(client):
    """Create dataset, import item, create label."""
    resp = client.post("/datasets", json={"name": "AnnTest", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    files = [("files", ("img.jpg", b"\xff\xd8\xff" + b"\x00" * 50, "image/jpeg"))]
    client.post(f"/datasets/{ds_id}/import", files=files)

    resp = client.get(f"/datasets/{ds_id}/items")
    item_id = resp.json()["data"]["items"][0]["id"]

    resp = client.post(
        f"/datasets/{ds_id}/labels",
        json={"name": "car", "color": "#FF0000"},
    )
    label_id = resp.json()["data"]["id"]

    return ds_id, item_id, label_id


def _bbox_json(x=0, y=0, w=10, h=10):
    return {
        "label_id": None,
        "annotation_type": "bbox",
        "shape_data": {"x": x, "y": y, "width": w, "height": h},
    }


def test_create_annotation(client):
    ds_id, item_id, label_id = _setup_with_label(client)

    response = client.post(
        f"/items/{item_id}/annotations",
        json={
            "label_id": label_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 10, "y": 20, "width": 100, "height": 50},
        },
    )
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["annotation_type"] == "bbox"
    assert data["label_name"] == "car"
    assert data["shape_data"]["x"] == 10


def test_create_annotation_invalid_label(client):
    ds_id, item_id, _ = _setup_with_label(client)

    response = client.post(
        f"/items/{item_id}/annotations",
        json={
            "label_id": 9999,
            "annotation_type": "bbox",
            "shape_data": {"x": 10, "y": 20, "width": 100, "height": 50},
        },
    )
    assert response.status_code == 422


def test_list_annotations(client):
    ds_id, item_id, label_id = _setup_with_label(client)

    client.post(
        f"/items/{item_id}/annotations",
        json={
            "label_id": label_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 0, "y": 0, "width": 50, "height": 50},
        },
    )

    response = client.get(f"/items/{item_id}/annotations")
    assert response.status_code == 200
    data = response.json()["data"]
    assert len(data) == 1


def test_batch_create_annotations(client):
    ds_id, item_id, label_id = _setup_with_label(client)

    # Create another label
    resp = client.post(f"/datasets/{ds_id}/labels", json={"name": "person"})
    label2_id = resp.json()["data"]["id"]

    bbox_ann = {
        "label_id": label_id,
        "annotation_type": "bbox",
        "shape_data": {"x": 0, "y": 0, "width": 10, "height": 10},
    }
    poly_ann = {
        "label_id": label2_id,
        "annotation_type": "polygon",
        "shape_data": {"points": [[0, 0], [10, 0], [10, 10]]},
    }

    response = client.post(
        f"/items/{item_id}/annotations/batch",
        json={"annotations": [bbox_ann, poly_ann]},
    )
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["created_count"] == 2


def test_batch_upsert_replaces_annotations(client):
    ds_id, item_id, label_id = _setup_with_label(client)

    # Create initial annotation
    client.post(
        f"/items/{item_id}/annotations",
        json={
            "label_id": label_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 0, "y": 0, "width": 10, "height": 10},
        },
    )

    # Batch replace
    new_ann = {
        "label_id": label_id,
        "annotation_type": "bbox",
        "shape_data": {"x": 5, "y": 5, "width": 20, "height": 20},
    }
    response = client.post(
        f"/items/{item_id}/annotations/batch",
        json={"annotations": [new_ann]},
    )
    assert response.status_code == 201

    # Verify only one annotation exists
    resp = client.get(f"/items/{item_id}/annotations")
    anns = resp.json()["data"]
    assert len(anns) == 1
    assert anns[0]["shape_data"]["x"] == 5


def test_delete_annotation(client):
    ds_id, item_id, label_id = _setup_with_label(client)

    resp = client.post(
        f"/items/{item_id}/annotations",
        json={
            "label_id": label_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 0, "y": 0, "width": 10, "height": 10},
        },
    )
    ann_id = resp.json()["data"]["id"]

    response = client.delete(f"/annotations/{ann_id}")
    assert response.status_code == 200
    assert response.json()["data"]["deleted"] is True

    # Verify it's gone
    resp = client.get(f"/items/{item_id}/annotations")
    assert len(resp.json()["data"]) == 0


def test_delete_annotation_not_found(client):
    response = client.delete("/annotations/9999")
    assert response.status_code == 404


def test_item_status_updates_after_annotation(client):
    ds_id, item_id, label_id = _setup_with_label(client)

    # Initially pending
    resp = client.get(f"/items/{item_id}")
    assert resp.json()["data"]["status"] == "pending"

    # Add annotation
    client.post(
        f"/items/{item_id}/annotations",
        json={
            "label_id": label_id,
            "annotation_type": "bbox",
            "shape_data": {"x": 0, "y": 0, "width": 10, "height": 10},
        },
    )
    resp = client.get(f"/items/{item_id}")
    assert resp.json()["data"]["status"] == "annotated"

    # Delete all annotations via batch
    client.post(f"/items/{item_id}/annotations/batch", json={"annotations": []})
    resp = client.get(f"/items/{item_id}")
    assert resp.json()["data"]["status"] == "pending"

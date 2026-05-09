def test_create_dataset(client):
    response = client.post(
        "/datasets",
        json={"name": "Test Dataset", "description": "A test", "data_type": "image"},
    )
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["name"] == "Test Dataset"
    assert data["data_type"] == "image"
    assert data["status"] == "active"
    assert data["id"] is not None


def test_create_dataset_text(client):
    response = client.post(
        "/datasets",
        json={"name": "Text Dataset", "data_type": "text"},
    )
    assert response.status_code == 201
    assert response.json()["data"]["data_type"] == "text"


def test_create_dataset_validation_error(client):
    response = client.post("/datasets", json={"name": "", "data_type": "image"})
    assert response.status_code == 422


def test_list_datasets(client):
    # Create two datasets
    client.post("/datasets", json={"name": "DS1", "data_type": "image"})
    client.post("/datasets", json={"name": "DS2", "data_type": "text"})

    response = client.get("/datasets")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total"] == 2
    assert len(data["items"]) == 2


def test_list_datasets_with_filters(client):
    client.post("/datasets", json={"name": "Img1", "data_type": "image"})
    client.post("/datasets", json={"name": "Txt1", "data_type": "text"})

    response = client.get("/datasets?data_type=image")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total"] == 1
    assert data["items"][0]["data_type"] == "image"


def test_list_datasets_pagination(client):
    for i in range(25):
        client.post("/datasets", json={"name": f"DS{i}", "data_type": "image"})

    response = client.get("/datasets?page=1&page_size=10")
    data = response.json()["data"]
    assert len(data["items"]) == 10
    assert data["total"] == 25
    assert data["total_pages"] == 3


def test_get_dataset(client):
    resp = client.post("/datasets", json={"name": "MyDS", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    response = client.get(f"/datasets/{ds_id}")
    assert response.status_code == 200
    assert response.json()["data"]["name"] == "MyDS"
    assert response.json()["data"]["label_count"] == 0


def test_get_dataset_not_found(client):
    response = client.get("/datasets/999")
    assert response.status_code == 404


def test_import_files(client):
    resp = client.post("/datasets", json={"name": "ImportDS", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    # Create a dummy image file

    files = [("files", ("test.jpg", b"\xff\xd8\xff\xe0" + b"\x00" * 100, "image/jpeg"))]
    response = client.post(f"/datasets/{ds_id}/import", files=files)
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["imported_count"] == 1
    assert data["items"][0]["filename"] == "test.jpg"


def test_import_invalid_file_type(client):
    resp = client.post("/datasets", json={"name": "ImportDS", "data_type": "image"})
    ds_id = resp.json()["data"]["id"]

    files = [("files", ("test.pdf", b"content", "application/pdf"))]
    response = client.post(f"/datasets/{ds_id}/import", files=files)
    assert response.status_code == 201
    data = response.json()["data"]
    assert data["imported_count"] == 0
    assert len(data["errors"]) == 1


def test_list_dataset_items(client):
    resp = client.post("/datasets", json={"name": "ItemDS", "data_type": "text"})
    ds_id = resp.json()["data"]["id"]

    # Import some files
    files = [
        ("files", ("t1.txt", b"hello", "text/plain")),
        ("files", ("t2.txt", b"world", "text/plain")),
    ]
    client.post(f"/datasets/{ds_id}/import", files=files)

    response = client.get(f"/datasets/{ds_id}/items")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total"] == 2
    assert len(data["items"]) == 2


def test_progress(client):
    resp = client.post("/datasets", json={"name": "ProgDS", "data_type": "text"})
    ds_id = resp.json()["data"]["id"]

    files = [
        ("files", ("a.txt", b"aaa", "text/plain")),
        ("files", ("b.txt", b"bbb", "text/plain")),
    ]
    client.post(f"/datasets/{ds_id}/import", files=files)

    response = client.get(f"/datasets/{ds_id}/progress")
    assert response.status_code == 200
    data = response.json()["data"]
    assert data["total_items"] == 2
    assert data["annotated_items"] == 0
    assert data["progress_percent"] == 0.0

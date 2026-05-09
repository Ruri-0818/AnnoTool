from fastapi import APIRouter

router = APIRouter(tags=["labels"])

# Label CRUD endpoints are in datasets.py since they share the /datasets/{id}/labels prefix.
# This file exists for organizational clarity per the project structure.

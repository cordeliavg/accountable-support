"""The team and the customers, for filters and forms."""

from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import Connection, select

from app.deps import get_conn
from app.models.core import agents, contacts, organizations

router = APIRouter(tags=["directory"])

Conn = Annotated[Connection, Depends(get_conn)]


class Agent(BaseModel):
    id: int
    name: str
    email: str


class Organization(BaseModel):
    id: int
    name: str
    industry: str


class Contact(BaseModel):
    id: int
    name: str
    job_title: str
    email: str
    organization_id: int
    organization_name: str


@router.get("/agents")
def list_agents(conn: Conn) -> list[Agent]:
    rows = conn.execute(select(agents).order_by(agents.c.name)).mappings()
    return [Agent(**r) for r in rows]


@router.get("/organizations")
def list_organizations(conn: Conn) -> list[Organization]:
    rows = conn.execute(select(organizations).order_by(organizations.c.name)).mappings()
    return [Organization(**r) for r in rows]


@router.get("/contacts")
def list_contacts(conn: Conn) -> list[Contact]:
    query = (
        select(contacts, organizations.c.name.label("organization_name"))
        .join(organizations, contacts.c.organization_id == organizations.c.id)
        .order_by(organizations.c.name, contacts.c.name)
    )
    return [Contact(**r) for r in conn.execute(query).mappings()]

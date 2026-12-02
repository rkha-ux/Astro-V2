"""Request bodies. Field names are camelCase to match the frontend's JSON.

Fields are optional here on purpose: the routes check them and answer with
Indonesian messages the UI shows as-is ({"message": "..."}).
"""

from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel

Role = Literal["praktikan", "asprak", "aslab"]


class RegisterIn(BaseModel):
    name: Optional[str] = None
    nim: Optional[str] = None
    email: Optional[str] = None
    password: Optional[str] = None


class LoginIn(BaseModel):
    userId: Optional[str] = None
    password: Optional[str] = None
    role: Optional[Role] = None


class SessionIn(BaseModel):
    course: Optional[str] = None
    className: Optional[str] = None
    lab: Optional[str] = None
    durationMin: Optional[int] = None
    startedAt: Optional[int] = None
    active: Optional[bool] = None


class StudentIn(BaseModel):
    name: Optional[str] = None
    nim: Optional[str] = None
    asprakId: Optional[str] = None


class StudentPatch(BaseModel):
    name: Optional[str] = None
    nim: Optional[str] = None
    asprakId: Optional[str] = None
    seat: Optional[str] = None

    model_config = {"extra": "ignore"}


class GenerateIn(BaseModel):
    asprakId: Optional[str] = None


class RaiseIn(BaseModel):
    studentId: Optional[str] = None


class ReassignIn(BaseModel):
    asprakId: Optional[str] = None

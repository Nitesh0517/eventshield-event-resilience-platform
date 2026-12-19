"""Authentication endpoints: register, login, demo access, profile."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import load_graph_data
from ..models import Event, User
from ..schemas.user import DemoLoginOut, TokenOut, UserLogin, UserOut, UserRegister, UserUpdate
from ..security import create_access_token, get_current_user, hash_password, verify_password
from ..seed import DEMO_EMAIL, ensure_demo
from ..services.scoring_engine import score_event
from ..utils.validators import clean_text

router = APIRouter(prefix="/api/auth", tags=["auth"])


def _token_response(user: User) -> TokenOut:
    return TokenOut(access_token=create_access_token(user.id), user=UserOut.model_validate(user))


@router.post("/register", status_code=status.HTTP_201_CREATED, response_model=TokenOut)
def register(payload: UserRegister, db: Session = Depends(get_db)) -> TokenOut:
    email = payload.email.lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")
    user = User(
        name=clean_text(payload.name, 120),
        email=email,
        organisation=clean_text(payload.organisation, 160),
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return _token_response(user)


@router.post("/login", response_model=TokenOut)
def login(payload: UserLogin, db: Session = Depends(get_db)) -> TokenOut:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password")
    return _token_response(user)


@router.post("/demo", response_model=DemoLoginOut)
def demo_login(db: Session = Depends(get_db)) -> DemoLoginOut:
    """Issue a session for the fictional demo account and ensure the TECHFEST 2027 data exists."""
    user, _ = ensure_demo(db)
    token = _token_response(user)
    return DemoLoginOut(access_token=token.access_token, user=token.user, demo_password_hint="")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(user)


@router.patch("/me", response_model=UserOut)
def update_me(payload: UserUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    if payload.name is not None:
        user.name = clean_text(payload.name, 120)
    if payload.organisation is not None:
        user.organisation = clean_text(payload.organisation, 160)
    if payload.new_password:
        user.password_hash = hash_password(payload.new_password)
    db.commit()
    db.refresh(user)
    return UserOut.model_validate(user)


@router.post("/logout")
def logout(user: User = Depends(get_current_user)) -> dict[str, str]:
    # Tokens are stateless. The client discards its token; this endpoint confirms the action.
    return {"message": f"Signed out {user.name}"}


# Keep imports used for demo-data awareness in one place.
_ = (DEMO_EMAIL, Event, load_graph_data, score_event)

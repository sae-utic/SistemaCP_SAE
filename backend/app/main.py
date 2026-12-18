from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import engine
from app.models import Base
from app.routers import areas, auth, catalogos, clientes, configuracion, empleados, roles, solicitudes


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="Sistema de Compras Públicas",
    description="API del Sistema de Compras Públicas.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(clientes.router)
app.include_router(empleados.router)
app.include_router(configuracion.router)
app.include_router(solicitudes.router)
app.include_router(catalogos.router)
app.include_router(areas.router)
app.include_router(roles.router)


@app.get("/health", tags=["Salud"])
def health_check() -> dict[str, str]:
    return {"status": "ok"}

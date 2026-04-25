"""
Search endpoint with SSE streaming.
POST /api/search  →  text/event-stream
Each event: data: <JSON>\n\n
Final event has type='complete' with results array.
"""
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession

from database import get_db
from schemas.hospital import SearchRequest
from agents.search_agent import run_search

router = APIRouter()


@router.post("")
async def search(
    request: SearchRequest,
    db: AsyncSession = Depends(get_db),
):
    return StreamingResponse(
        run_search(
            query=request.query,
            db=db,
            lat=request.lat,
            lng=request.lng,
            max_results=request.max_results,
            min_trust_score=request.min_trust_score,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


import os
import base64
import asyncio
import time
import json

from dotenv import load_dotenv
from fastapi import (
    FastAPI,
    WebSocket,
    WebSocketDisconnect,
    HTTPException
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from google import genai
from google.genai import types

# --------------------------------
# ENVIRONMENT
# --------------------------------

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")

GEMINI_TEXT_MODEL = os.getenv(
    "GEMINI_TEXT_MODEL",
    "gemini-3.5-flash-lite"
)

GEMINI_LIVE_MODEL = "gemini-4-live"

if not GOOGLE_API_KEY:
    raise ValueError("GOOGLE_API_KEY missing in .env")


# --------------------------------
# GEMINI CLIENT
# --------------------------------

gemini_client = genai.Client(
    api_key=GOOGLE_API_KEY,
    http_options={"api_version": "v1beta"}
)


# --------------------------------
# FASTAPI
# --------------------------------

app = FastAPI(
    title="AI Business Management Platform"
)


# --------------------------------
# CORS CONFIGURATION
# --------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "https://ai-business-agent-rosy.vercel.app",
        "https://ai-business-agent-iqhop7fe7-mehulpandey95s-projects.vercel.app",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------
# AI SYSTEM PROMPT
# --------------------------------

SYSTEM_PROMPT = """
You are the AI Business Assistant inside an AI Business Management Platform.

Help business owners manage and improve their businesses.

You can assist with:
- Business management
- Sales and revenue
- Expenses
- Profit and loss
- Employee and salary management
- Inventory and stock
- Customers and suppliers
- Marketing and business growth
- Business planning and reporting

RULES:

1. Give practical and clear answers.
2. Use simple professional language.
3. Never invent business figures.
4. Never claim access to records that were not provided.
5. Never confuse revenue with profit.
6. Ask for missing information when necessary.
7. Never claim that a real payment or action was completed.
8. Recommendations must be approved by the business owner
   before any real business action.
9. Use tables and lists when useful.
10. Behave like a professional business consultant.
"""


# --------------------------------
# REQUEST MODELS
# --------------------------------

class ChatMessage(BaseModel):
    role: str
    content: str = Field(min_length=1, max_length=12000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=12000)
    history: list[ChatMessage] = Field(default_factory=list)


# --------------------------------
# GEMINI MESSAGE BUILDER
# --------------------------------

def build_gemini_history(request: ChatRequest):

    contents = []

    for item in request.history[-20:]:

        if item.role == "user":
            role = "user"

        elif item.role == "assistant":
            role = "model"

        else:
            continue

        contents.append(
            types.Content(
                role=role,
                parts=[types.Part.from_text(text=item.content)]
            )
        )

    contents.append(
        types.Content(
            role="user",
            parts=[types.Part.from_text(text=request.message)]
        )
    )

    return contents


# --------------------------------
# HOME
# --------------------------------

@app.get("/")
async def home():

    return {
        "message": "AI Business Management Platform is running",
        "text_assistant": "Gemini",
        "voice_assistant": "Gemini Live",
        "status": "online"
    }


@app.get("/health")
async def health():

    return {"status": "healthy"}


# --------------------------------
# GEMINI TEXT - NORMAL JSON
# --------------------------------

@app.post("/api/chat")
async def text_assistant(request: ChatRequest):

    start_time = time.perf_counter()

    try:

        response = await gemini_client.aio.models.generate_content(
            model=GEMINI_TEXT_MODEL,
            contents=build_gemini_history(request),
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.7
            )
        )

        answer = response.text or ""

        elapsed = time.perf_counter() - start_time

        print(f"Gemini response time: {elapsed:.2f} seconds")

        return {
            "type": "text",
            "answer": answer,
            "response_time": round(elapsed, 2)
        }

    except Exception as error:

        print("Gemini text error:", repr(error))

        raise HTTPException(
            status_code=502,
            detail="Gemini text assistant is temporarily unavailable."
        )


# --------------------------------
# GEMINI TEXT - STREAMING
# --------------------------------

@app.post("/api/chat/stream")
async def text_assistant_stream(request: ChatRequest):

    async def generate():

        start_time = time.perf_counter()
        first_token = True

        try:

            stream = await gemini_client.aio.models.generate_content_stream(
                model=GEMINI_TEXT_MODEL,
                contents=build_gemini_history(request),
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=0.7
                )
            )

            async for chunk in stream:

                content = chunk.text

                if content:

                    if first_token:

                        elapsed = time.perf_counter() - start_time

                        print(
                            f"Gemini first token time: {elapsed:.2f} seconds"
                        )

                        first_token = False

                    yield (
                        "data: "
                        + json.dumps({"text": content})
                        + "\n\n"
                    )

            yield "data: [DONE]\n\n"

        except Exception as error:

            print("Gemini streaming error:", repr(error))

            yield (
                "data: "
                + json.dumps({
                    "error": "AI response interrupted. Please try again."
                })
                + "\n\n"
            )

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no"
        }
    )


# --------------------------------
# GEMINI LIVE VOICE ASSISTANT
# --------------------------------

@app.websocket("/ws")
async def voice_assistant(websocket: WebSocket):

    await websocket.accept()

    tasks = []

    try:

        async with gemini_client.aio.live.connect(
            model=GEMINI_LIVE_MODEL,
            config={
                "response_modalities": ["AUDIO"]
            }
        ) as session:

            await websocket.send_json({
                "type": "connected",
                "message": "Gemini Live connected"
            })

            async def receive_from_browser():

                while True:

                    message = await websocket.receive_json()

                    if "text" in message:

                        await session.send_realtime_input(
                            text=message["text"]
                        )

                    elif "audio" in message:

                        audio_bytes = base64.b64decode(
                            message["audio"]
                        )

                        await session.send_realtime_input(
                            audio={
                                "data": audio_bytes,
                                "mime_type": "audio/pcm;rate=16000"
                            }
                        )

            async def send_to_browser():

                while True:

                    async for response in session.receive():

                        if not response.server_content:
                            continue

                        content = response.server_content

                        if content.model_turn:

                            for part in content.model_turn.parts:

                                if part.text:

                                    await websocket.send_json({
                                        "type": "text",
                                        "data": part.text
                                    })

                                if part.inline_data:

                                    await websocket.send_json({
                                        "type": "audio",
                                        "data": base64.b64encode(
                                            part.inline_data.data
                                        ).decode("utf-8"),
                                        "mime_type": part.inline_data.mime_type
                                    })

                        if content.turn_complete:

                            await websocket.send_json({
                                "type": "complete"
                            })

            tasks = [
                asyncio.create_task(receive_from_browser()),
                asyncio.create_task(send_to_browser())
            ]

            done, pending = await asyncio.wait(
                tasks,
                return_when=asyncio.FIRST_COMPLETED
            )

            for task in pending:
                task.cancel()

            await asyncio.gather(
                *pending,
                return_exceptions=True
            )

            for task in done:

                exception = task.exception()

                if exception:
                    raise exception

    except WebSocketDisconnect:

        print("Browser disconnected")

    except asyncio.CancelledError:

        raise

    except Exception as error:

        print("Voice assistant error:", repr(error))

        try:

            await websocket.send_json({
                "type": "error",
                "message": "Voice assistant temporarily unavailable."
            })

        except Exception:
            pass

    finally:

        for task in tasks:

            if not task.done():
                task.cancel()

        if tasks:

            await asyncio.gather(
                *tasks,
                return_exceptions=True
            )

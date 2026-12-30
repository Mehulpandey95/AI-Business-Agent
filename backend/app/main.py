
import os
import base64
import binascii
import asyncio
import time
import json
import io
from pathlib import Path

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

from pypdf import PdfReader
from docx import Document
from openpyxl import load_workbook
import xlrd
from pptx import Presentation
from PIL import Image
from striprtf.striprtf import rtf_to_text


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
# FILE LIMITS
# --------------------------------

MAX_FILE_SIZE = 15 * 1024 * 1024
MAX_TOTAL_FILE_SIZE = 25 * 1024 * 1024
MAX_FILES = 5
MAX_EXTRACTED_TEXT = 100000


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
- Reading and analyzing uploaded documents
- Extracting information from uploaded files
- Summarizing reports, spreadsheets and presentations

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
11. When analyzing files, use only the information available
    in the uploaded files and conversation.
12. Clearly mention when a file does not contain the
    information needed to answer a question.
13. When file content is provided in the current message,
    analyze that content before claiming that no file was uploaded.
"""


# --------------------------------
# REQUEST MODELS
# --------------------------------

class ChatMessage(BaseModel):
    role: str
    content: str = Field(min_length=1, max_length=12000)


class Attachment(BaseModel):
    name: str
    mimeType: str
    size: int = Field(ge=0)
    textContent: str | None = None
    base64Data: str | None = None


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=12000)
    history: list[ChatMessage] = Field(default_factory=list)
    attachments: list[Attachment] = Field(default_factory=list)


# --------------------------------
# TEXT DECODING
# --------------------------------

def decode_text(data: bytes) -> str:

    try:
        return data.decode("utf-8-sig")

    except UnicodeDecodeError:
        return data.decode("latin-1", errors="replace")


# --------------------------------
# FILE TEXT EXTRACTION
# --------------------------------

def extract_file_text(name: str, data: bytes) -> str:

    extension = Path(name).suffix.lower()

    text_extensions = {
        ".txt", ".csv", ".tsv", ".json", ".xml",
        ".yaml", ".yml", ".md", ".log",
        ".py", ".js", ".ts", ".jsx", ".tsx",
        ".html", ".css", ".sql", ".java",
        ".c", ".cpp", ".h", ".hpp",
        ".sh", ".bat", ".ps1", ".ini", ".toml"
    }

    if extension in text_extensions:
        return decode_text(data)

    # PDF

    if extension == ".pdf":

        reader = PdfReader(io.BytesIO(data))

        if reader.is_encrypted:
            raise ValueError(
                "Password-protected PDF files are not supported."
            )

        pages = []

        for page_number, page in enumerate(
            reader.pages,
            start=1
        ):

            text = page.extract_text() or ""

            pages.append(
                f"\n--- Page {page_number} ---\n{text}"
            )

        return "\n".join(pages)

    # DOCX

    if extension == ".docx":

        document = Document(io.BytesIO(data))

        output = []

        for paragraph in document.paragraphs:

            if paragraph.text.strip():
                output.append(paragraph.text)

        for table in document.tables:

            for row in table.rows:

                output.append(
                    " | ".join(
                        cell.text for cell in row.cells
                    )
                )

        return "\n".join(output)

    # XLSX

    if extension == ".xlsx":

        workbook = load_workbook(
            io.BytesIO(data),
            read_only=True,
            data_only=True
        )

        output = []

        for sheet in workbook.worksheets:

            output.append(
                f"\n--- Sheet: {sheet.title} ---"
            )

            for row in sheet.iter_rows(values_only=True):

                values = [
                    str(value) if value is not None else ""
                    for value in row
                ]

                if any(values):
                    output.append(" | ".join(values))

        workbook.close()

        return "\n".join(output)

    # XLS

    if extension == ".xls":

        workbook = xlrd.open_workbook(
            file_contents=data
        )

        output = []

        for sheet in workbook.sheets():

            output.append(
                f"\n--- Sheet: {sheet.name} ---"
            )

            for row_number in range(sheet.nrows):

                values = [
                    str(value)
                    for value in sheet.row_values(row_number)
                ]

                output.append(" | ".join(values))

        return "\n".join(output)

    # PPTX

    if extension == ".pptx":

        presentation = Presentation(io.BytesIO(data))

        output = []

        for slide_number, slide in enumerate(
            presentation.slides,
            start=1
        ):

            output.append(
                f"\n--- Slide {slide_number} ---"
            )

            for shape in slide.shapes:

                if shape.has_text_frame:
                    output.append(shape.text)

                if shape.has_table:

                    for row in shape.table.rows:

                        output.append(
                            " | ".join(
                                cell.text
                                for cell in row.cells
                            )
                        )

        return "\n".join(output)

    # RTF

    if extension == ".rtf":
        return rtf_to_text(decode_text(data))

    raise ValueError(
        f"Unsupported file format: {extension or 'unknown'}"
    )


# --------------------------------
# ATTACHMENT PROCESSOR
# --------------------------------

def process_attachments(attachments: list[Attachment]):

    if len(attachments) > MAX_FILES:

        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_FILES} files are allowed per message."
        )

    total_size = 0
    parts = []

    print(
        f"[FILES] Received {len(attachments)} attachment(s)"
    )

    for attachment in attachments:

        name = Path(attachment.name).name

        if not name:

            raise HTTPException(
                status_code=400,
                detail="Invalid attachment filename."
            )

        if attachment.size > MAX_FILE_SIZE:

            raise HTTPException(
                status_code=413,
                detail=f"{name} exceeds the 15 MB file limit."
            )

        total_size += attachment.size

        if total_size > MAX_TOTAL_FILE_SIZE:

            raise HTTPException(
                status_code=413,
                detail="Total attachment size exceeds 25 MB."
            )

        content = ""

        # FRONTEND TEXT FILE CONTENT

        if attachment.textContent is not None:

            content = attachment.textContent

            print(
                f"[FILES] {name}: textContent received, "
                f"{len(content)} characters"
            )

        # BASE64 FILE CONTENT

        elif attachment.base64Data is not None:

            try:

                file_bytes = base64.b64decode(
                    attachment.base64Data,
                    validate=True
                )

            except (binascii.Error, ValueError):

                raise HTTPException(
                    status_code=400,
                    detail=f"Invalid file data: {name}"
                )

            if len(file_bytes) > MAX_FILE_SIZE:

                raise HTTPException(
                    status_code=413,
                    detail=f"{name} exceeds the 15 MB file limit."
                )

            extension = Path(name).suffix.lower()

            # IMAGES

            if extension in {
                ".png", ".jpg", ".jpeg",
                ".webp", ".gif", ".bmp"
            }:

                try:

                    with Image.open(
                        io.BytesIO(file_bytes)
                    ) as image:

                        image.verify()

                except Exception:

                    raise HTTPException(
                        status_code=400,
                        detail=f"Invalid or corrupted image: {name}"
                    )

                mime_type = attachment.mimeType

                if not mime_type.startswith("image/"):

                    mime_type = {
                        ".jpg": "image/jpeg",
                        ".jpeg": "image/jpeg",
                        ".png": "image/png",
                        ".webp": "image/webp",
                        ".gif": "image/gif",
                        ".bmp": "image/bmp"
                    }[extension]

                parts.append(
                    types.Part.from_bytes(
                        data=file_bytes,
                        mime_type=mime_type
                    )
                )

                print(
                    f"[FILES] {name}: image attached to Gemini"
                )

                continue

            # DOCUMENT EXTRACTION

            try:

                content = extract_file_text(
                    name,
                    file_bytes
                )

                print(
                    f"[FILES] {name}: extracted "
                    f"{len(content)} characters"
                )

            except Exception as error:

                print(
                    f"[FILES] Extraction failed for "
                    f"{name}: {repr(error)}"
                )

                raise HTTPException(
                    status_code=400,
                    detail=f"Could not read {name}: {str(error)}"
                )

        else:

            raise HTTPException(
                status_code=400,
                detail=f"No readable file data found for {name}."
            )

        # CHECK EMPTY FILE CONTENT

        if not content.strip():

            raise HTTPException(
                status_code=400,
                detail=(
                    f"{name} contains no readable text. "
                    "Scanned PDFs may require OCR."
                )
            )

        # LIMIT EXTRACTED CONTENT

        if len(content) > MAX_EXTRACTED_TEXT:

            content = (
                content[:MAX_EXTRACTED_TEXT]
                + "\n\n[File content truncated.]"
            )

        # PREPARE FILE CONTENT FOR GEMINI

        file_prompt = (
            f"UPLOADED FILE: {name}\n"
            f"Use the following extracted file content "
            f"when answering the user's question.\n"
            f"----- FILE CONTENT START -----\n"
            f"{content}\n"
            f"----- FILE CONTENT END -----"
        )

        parts.append(
            types.Part.from_text(
                text=file_prompt
            )
        )

        print(
            f"[FILES] {name}: successfully added to Gemini context"
        )

    return parts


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
                parts=[
                    types.Part.from_text(
                        text=item.content
                    )
                ]
            )
        )

    user_parts = [
        types.Part.from_text(
            text=request.message
        )
    ]

    attachment_parts = process_attachments(
        request.attachments
    )

    print(
        f"[GEMINI] User message received. "
        f"Attachments: {len(request.attachments)}, "
        f"File parts: {len(attachment_parts)}"
    )

    user_parts.extend(attachment_parts)

    contents.append(
        types.Content(
            role="user",
            parts=user_parts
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
        "file_assistant": "Enabled",
        "status": "online"
    }


# --------------------------------
# HEALTH CHECK
# --------------------------------

@app.get("/health")
async def health():

    return {
        "status": "healthy"
    }


# --------------------------------
# GEMINI TEXT - NORMAL JSON
# --------------------------------

@app.post("/api/chat")
async def text_assistant(request: ChatRequest):

    start_time = time.perf_counter()

    try:

        contents = build_gemini_history(request)

        response = await gemini_client.aio.models.generate_content(
            model=GEMINI_TEXT_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                temperature=0.7
            )
        )

        answer = response.text or ""

        elapsed = time.perf_counter() - start_time

        print(
            f"Gemini response time: {elapsed:.2f} seconds"
        )

        return {
            "type": "text",
            "answer": answer,
            "response_time": round(elapsed, 2)
        }

    except HTTPException:
        raise

    except Exception as error:

        print(
            "Gemini text error:",
            repr(error)
        )

        raise HTTPException(
            status_code=502,
            detail="Gemini text assistant is temporarily unavailable."
        )


# --------------------------------
# GEMINI TEXT - STREAMING
# --------------------------------

@app.post("/api/chat/stream")
async def text_assistant_stream(request: ChatRequest):

    try:

        contents = build_gemini_history(request)

    except HTTPException:
        raise

    except Exception as error:

        print(
            "[FILES] Request preparation error:",
            repr(error)
        )

        raise HTTPException(
            status_code=400,
            detail="Could not prepare uploaded files."
        )

    async def generate():

        start_time = time.perf_counter()
        first_token = True

        try:

            stream = await gemini_client.aio.models.generate_content_stream(
                model=GEMINI_TEXT_MODEL,
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=SYSTEM_PROMPT,
                    temperature=0.7
                )
            )

            async for chunk in stream:

                content = chunk.text

                if content:

                    if first_token:

                        elapsed = (
                            time.perf_counter() - start_time
                        )

                        print(
                            f"Gemini first token time: "
                            f"{elapsed:.2f} seconds"
                        )

                        first_token = False

                    yield (
                        "data: "
                        + json.dumps({
                            "text": content
                        })
                        + "\n\n"
                    )

            yield "data: [DONE]\n\n"

        except Exception as error:

            print(
                "Gemini streaming error:",
                repr(error)
            )

            yield (
                "data: "
                + json.dumps({
                    "error": (
                        "AI response interrupted. "
                        "Please try again."
                    )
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
                asyncio.create_task(
                    receive_from_browser()
                ),
                asyncio.create_task(
                    send_to_browser()
                )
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

        print(
            "Voice assistant error:",
            repr(error)
        )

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

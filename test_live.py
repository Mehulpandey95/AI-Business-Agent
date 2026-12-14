
import asyncio
import os

from dotenv import load_dotenv
from google import genai

# Load API key from .env
load_dotenv()

api_key = os.getenv("GOOGLE_API_KEY")

if not api_key:
    raise ValueError(
        "GOOGLE_API_KEY missing hai. Apni .env file check karo."
    )

# Gemini client
client = genai.Client(
    api_key=api_key,
    http_options={"api_version": "v1beta"}
)

# Gemini Live model
MODEL = "gemini-4-live"


async def main():
    print("Connecting to Gemini Live...")

    try:
        async with client.aio.live.connect(
            model=MODEL,
            config={
                "response_modalities": ["AUDIO"]
            }
        ) as session:

            print("SUCCESS: Gemini Live connected!")

            await session.send_realtime_input(
                text="Hello! Introduce yourself as an AI business receptionist."
            )

            async for response in session.receive():

                if response.server_content:
                    content = response.server_content

                    if content.model_turn:
                        for part in content.model_turn.parts:

                            if part.text:
                                print("Gemini:", part.text)

                            if part.inline_data:
                                print("Audio response received!")

                    if content.turn_complete:
                        print("Response completed.")
                        break

    except Exception as error:
        print("\nGemini Live connection failed!")
        print("Error:", error)


if __name__ == "__main__":
    asyncio.run(main())

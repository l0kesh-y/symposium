from groq import Groq
import os
from dotenv import load_dotenv

load_dotenv()

def run_code(language, code, input_data):
    api_key = os.environ.get("GROQ_API_KEY", "")
    
    if not api_key:
        return "Error: GROQ_API_KEY is not configured. Please add your Groq API key to the .env file."
    
    try:
        client = Groq(api_key=api_key)
        
        prompt = f"""Execute this {language} code and return ONLY the program output:

{code}

Input: {input_data if input_data else "No input"}

Return only what the program would print to stdout."""

        print(f"DEBUG: Using model: llama-3.1-8b-instant")  # Debug line
        
        response = client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[
                {"role": "user", "content": prompt}
            ],
            temperature=0,
            max_tokens=1000
        )

        return response.choices[0].message.content.strip()
    
    except Exception as e:
        print(f"DEBUG: Exception occurred: {str(e)}")  # Debug line
        return f"Execution Error: {str(e)}"
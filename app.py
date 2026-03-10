from flask import Flask, render_template, request, jsonify
import os
from groq import Groq
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)

# Initialize Groq client
groq_client = Groq(api_key=os.getenv('GROQ_API_KEY'))

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/compile", methods=["POST"])
def compile_code():
    try:
        data = request.json
        language = data.get("language", "python")
        code = data.get("code", "")
        input_data = data.get("input", "")
        
        if not code.strip():
            return jsonify({"output": "Error: Please provide some code to execute"})
        
        # Create prompt for code execution
        prompt = f"""You are a precise code execution simulator. Execute this {language} code and return the exact output or error.

Language: {language}
Code:
{code}

Input (stdin):
{input_data if input_data else "No input provided"}

CRITICAL INSTRUCTIONS:
1. Execute the code step by step as if running on a real compiler/interpreter
2. If there are ANY errors (syntax, compilation, runtime, logic), return them EXACTLY as they would appear
3. Include line numbers, error types, and detailed error messages
4. For compilation errors, show the exact compiler output
5. For runtime errors, show the exact exception/error message
6. For syntax errors, show where the error occurs
7. If code runs successfully, return ONLY the program output
8. Handle stdin input if the program reads from it
9. For Java: assume class name is "Main" and compile with javac then run with java
10. For C/C++: assume compilation with gcc/g++ then execution
11. Return errors in their native format (Python traceback, Java stack trace, C compiler errors, etc.)

Execute now and return the result:"""

        # Execute using Groq
        response = groq_client.chat.completions.create(
            model="llama-3.1-8b-instant",
            messages=[{"role": "user", "content": prompt}],
            temperature=0,
            max_tokens=1000
        )
        
        output = response.choices[0].message.content.strip()
        
        # Server-side error detection and enhancement
        if output:
            # Check for common error patterns
            error_indicators = [
                'error', 'exception', 'traceback', 'failed', 'failure',
                'syntax error', 'runtime error', 'compilation error',
                'segmentation fault', 'null pointer', 'stack overflow',
                'out of bounds', 'undefined', 'not found', 'invalid',
                'illegal', 'cannot', 'unable', 'missing', 'expected',
                'unexpected', 'fatal', 'panic', 'abort', 'crash',
                'compile error', 'link error', 'parse error',
                'exit code', 'core dumped', 'access violation'
            ]
            
            output_lower = output.lower()
            is_error = any(indicator in output_lower for indicator in error_indicators)
            
            # Also check for specific error patterns
            if not is_error:
                import re
                # Check for line:column error format
                if re.search(r'\b\d+:\d+:\s*(error|warning)', output_lower):
                    is_error = True
                # Check for stack trace patterns
                elif re.search(r'at .+\(.+:\d+\)', output):
                    is_error = True
                # Check for Python traceback
                elif 'Traceback (most recent call last):' in output:
                    is_error = True
            
            # Mark as error in response for client-side handling
            return jsonify({
                "output": output,
                "isError": is_error
            })
        
        return jsonify({"output": output})
        
    except Exception as e:
        return jsonify({"output": f"Error: {str(e)}"})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port, debug=True)
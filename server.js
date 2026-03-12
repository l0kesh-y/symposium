const express = require("express");
const path = require("path");
const dotenv = require("dotenv");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;
const GROQ_API_KEY = process.env.GROQ_API_KEY;

app.use(express.json({ limit: "1mb" }));
app.use("/static", express.static(path.join(__dirname, "static")));

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "templates", "index.html"));
});

const allowedLanguages = new Set(["python", "javascript", "java", "c", "cpp"]);

function buildPrompt(language, code, inputData) {
  const javaNote = language === "java" ? "Assume the file name is Main.java and the public class is Main." : "";
  return `You are a precise code execution simulator.
Return ONLY a JSON object with this schema:
{"status":"ok"|"error","output":"<exact program output or exact compiler/runtime error>"}
Do not wrap in markdown. Do not add commentary.

Language: ${language}
${javaNote}
Code:
${code}

Input (stdin):
${inputData ? inputData : "No input provided"}

Rules:
1. Execute as a real compiler/interpreter would
2. Preserve exact error formats (tracebacks, compiler output, etc.)
3. For Java: class name Main, file name Main.java, compile with javac then run with java
4. For C/C++: compile with gcc/g++ then run
5. If success, output should be ONLY the program output
6. If error, output should be ONLY the error text
7. Do NOT describe compilation steps or show commands
8. Do NOT include any markdown

Respond with JSON only.`;
}

function safeParseJson(text) {
  if (!text) return null;
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  const candidate = text.slice(start, end + 1);
  try {
    return JSON.parse(candidate);
  } catch (err) {
    return null;
  }
}

function cleanOutput(text) {
  if (!text) return "";
  let cleaned = text.trim();
  cleaned = cleaned.replace(/```[a-zA-Z]*\n([\s\S]*?)```/g, "$1");
  const outputIndex = cleaned.toLowerCase().lastIndexOf("output:");
  if (outputIndex !== -1) {
    cleaned = cleaned.slice(outputIndex + 7);
  }
  cleaned = cleaned.split("\n").filter((line) => {
    const trimmed = line.trim();
    if (!trimmed) return true;
    if (trimmed.startsWith("**") && trimmed.endsWith("**")) return false;
    if (trimmed.startsWith("#")) return false;
    if (trimmed.toLowerCase().startsWith("code:")) return false;
    if (trimmed.toLowerCase().startsWith("language:")) return false;
    if (trimmed.toLowerCase().startsWith("input")) return false;
    if (trimmed.toLowerCase().startsWith("step")) return false;
    if (trimmed.toLowerCase().startsWith("compilation")) return false;
    if (trimmed.toLowerCase().startsWith("execution")) return false;
    return true;
  }).join("\n");
  return cleaned.trim();
}

function detectError(output) {
  if (!output) return false;
  const patterns = [
    /^Traceback /m,
    /Exception in thread /,
    /\bSyntaxError\b/,
    /\bTypeError\b/,
    /\bReferenceError\b/,
    /\bNameError\b/,
    /\bCompilation failed\b/i,
    /\bundefined reference\b/i,
    /\bld: /i,
    /\bSegmentation fault\b/i,
    /\bSIGSEGV\b/i,
    /\berror:\s/i,
    /\bfatal error\b/i
  ];
  return patterns.some((pattern) => pattern.test(output));
}

app.post("/compile", async (req, res) => {
  try {
    if (!GROQ_API_KEY) {
      return res.json({ output: "Error: GROQ_API_KEY is not set on the server", isError: true });
    }

    const { language = "python", code = "", input = "" } = req.body || {};
    if (!allowedLanguages.has(language)) {
      return res.json({ output: "Error: Unsupported language", isError: true });
    }

    if (!code || !code.trim()) {
      return res.json({ output: "Error: Please provide some code to execute", isError: true });
    }

    const prompt = buildPrompt(language, code, input);

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${GROQ_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "llama-3.1-8b-instant",
        messages: [
          { role: "system", content: "You must answer with strict JSON only." },
          { role: "user", content: prompt }
        ],
        temperature: 0,
        max_tokens: 1200
      })
    });

    if (!response.ok) {
      const text = await response.text();
      return res.json({
        output: `Error: Groq API request failed (${response.status}) ${text}`,
        isError: true
      });
    }

    const data = await response.json();
    const raw = (data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content) ?
      data.choices[0].message.content.trim() : "";

    const parsed = safeParseJson(raw);
    if (parsed && typeof parsed.output === "string") {
      const output = parsed.output.trim();
      const isError = parsed.status === "error";
      return res.json({ output: output || "", isError });
    }

    const cleaned = cleanOutput(raw);
    const isError = detectError(cleaned);
    return res.json({ output: cleaned || raw, isError });
  } catch (error) {
    return res.json({ output: `Error: ${error.message}`, isError: true });
  }
});

app.listen(PORT, () => {
  console.log(`B2C Compiler running on port ${PORT}`);
});

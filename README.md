# WealthPulse Pro 🚀
### Mutual Funds, ETFs & Live Gold/Silver India – Chrome Extension

WealthPulse Pro is a Chrome extension designed to simplify investment research and basic financial planning for Indian investors. It brings Mutual Funds, ETFs, Gold and Silver prices, investment calculators, portfolio comparisons, and AI-powered experimentation together in one convenient interface.

The project started with a simple idea: create a user-friendly platform where investors can explore investment opportunities and perform basic investment calculations without switching between multiple websites.

With **v4.3 – AI Lab Edition**, WealthPulse Pro introduces multi-model AI integration, streaming responses, structured JSON generation, automated validation, and model benchmarking.

---

## ✨ Key Features

### 📊 Investment Discovery
- **Top 10 Mutual Funds** – Discover popular mutual fund options.
- **ETF Discovery** – Explore Exchange Traded Funds.
- **Live Gold & Silver Prices** – Track gold and silver prices in India.
- **Side-by-Side Comparison** – Compare investment options to make more informed decisions.

### 🧮 Investment Calculators
- **SIP Calculator** – Estimate potential returns on monthly investments.
- **Lumpsum Simulator** – Calculate projected returns on one-time investments.

### 🤖 AI Lab – Multi-Model AI Integration

The AI Lab introduces an experimental environment for exploring and comparing cloud-based and locally hosted AI models.

**Supported AI Models:**

| AI Provider | Model | Integration |
|---|---|---|
| Google Gemini | Gemini Flash-Lite | Cloud API |
| Ollama | Qwen2.5:0.5b | Local AI |

**AI Lab Capabilities:**

- **Multi-Model Integration** – Connect Gemini and locally running Ollama models.
- **Streaming Responses** – Display AI-generated responses incrementally as they arrive.
- **Structured JSON Generation** – Generate JSON responses following a defined JSON Schema.
- **JSON Schema Validation** – Validate every model response against the expected schema.
- **Automatic Retry** – Retry once when validation fails, including the validation error in the correction request.
- **Model Benchmarking** – Execute baseline tasks against both models.
- **Performance Metrics** – Compare execution success, valid JSON rate, response latency, and estimated API cost.
- **Local AI Execution** – Experiment with Ollama without paying per-request model API charges.

### 🔐 Security & Privacy

- Gemini API keys are not hardcoded into extension source code.
- API keys are held in memory during the session rather than persisted in Chrome storage or local storage.
- Ollama runs locally on the user's machine.
- No Ollama API key is required.
- AI provider credentials should never be committed to GitHub.

**Note:** Session-only API key handling does not make browser-side API credentials completely secret. A backend API gateway with server-side secret management is recommended before public commercial distribution.

---

## 🛠️ Technology & Tools

| Category | Technology |
|---|---|
| Application | Chrome Extension |
| Frontend | HTML, CSS, JavaScript |
| Cloud AI | Google Gemini API |
| Local AI | Ollama |
| Local AI Model | Qwen2.5:0.5b |
| Structured Output | JSON Schema |
| JSON Validation | Schema Validator |
| Streaming | Fetch / Streaming Responses |
| Development Approach | AI-Assisted Prompt-Driven Development |

---

## 🚀 Installation from Source

### Prerequisites

- Google Chrome browser.
- Windows 10/11, macOS, or Linux.
- Gemini API key for Gemini integration.
- Ollama installed locally for Qwen integration.

### Install WealthPulse Pro

1. Clone this repository:

   ```bash
   git clone <repository-url>
   ```

2. Open Chrome and navigate to:

   ```text
   chrome://extensions
   ```

3. Enable **Developer mode** (top-right corner).

4. Click **Load unpacked**.

5. Select the extracted WealthPulse Pro project folder containing `manifest.json`.

6. Pin WealthPulse Pro to the Chrome toolbar.

---

## 🤖 Setting Up Gemini AI

1. Obtain a Gemini API key from Google AI Studio.
2. Open WealthPulse Pro.
3. Navigate to AI Lab.
4. Configure the Gemini provider using your API key.
5. Test the connection.
6. Run your baseline evaluation.

API keys should be entered only when required and should not be committed to the repository.

---

## 🦙 Setting Up Ollama (Local AI)

Ollama allows you to run AI models locally without requiring a cloud API key.

### Step 1: Install Ollama

Download and install Ollama:

https://ollama.com/download/windows

### Step 2: Download Qwen2.5:0.5b

Open Windows PowerShell or Command Prompt:

```powershell
ollama pull qwen2.5:0.5b
```

### Step 3: Verify Installation

```powershell
ollama list
```

### Step 4: Run the Model

```powershell
ollama run qwen2.5:0.5b
```

### Step 5: Verify Ollama API

Ollama normally exposes its local API at:

```text
http://localhost:11434
```

Test the API:

```powershell
Invoke-RestMethod http://localhost:11434/api/tags
```

### Step 6: Configure Chrome Extension Access

If Chrome reports an Ollama HTTP 403 error, configure Ollama to allow requests from your extension origin.

Find your extension ID at:

```text
chrome://extensions
```

Execute the following PowerShell command, replacing the placeholder with your actual extension ID:

```powershell
[Environment]::SetEnvironmentVariable(
    "OLLAMA_ORIGINS",
    "chrome-extension://YOUR_EXTENSION_ID",
    "User"
)
```

Restart Ollama from the Windows system tray for the configuration to take effect.

Keep Ollama running while using the local AI provider.

---

## 📈 AI Model Benchmarking

The AI Lab provides a baseline evaluation environment for comparing Gemini Flash-Lite and Ollama Qwen2.5:0.5b.

The evaluation tracks:

| Metric | Description |
|---|---|
| Execution Success | Whether the model completed the task successfully |
| Valid JSON Rate | Percentage of responses passing JSON Schema validation |
| Response Latency | Time taken to generate the response |
| Estimated Cost | Approximate model API cost per request |

The benchmark results depend on actual execution and may vary according to hardware, network conditions, model configuration, and API pricing.

Ollama has no per-request API charge, although local hardware and electricity costs apply.

---

## 💡 What Makes This Project Special?

WealthPulse Pro is also an experiment in **AI-assisted application development and prompt-driven engineering**.

The application demonstrates how AI tools can accelerate the software development lifecycle, from transforming ideas into functional features to integrating multiple AI providers.

The AI Lab takes this further by exploring:

- Multi-model AI architecture.
- Cloud versus local AI execution.
- Streaming AI responses.
- Structured AI output using JSON Schema.
- Automated validation and error correction.
- Model performance and cost comparison.
- Secure API integration practices.

It has been a valuable hands-on experience combining product thinking, prompt engineering, software architecture, and application development.

---

## 🎥 Product Demo

Watch WealthPulse Pro in action:

https://youtu.be/_Qv5uw6dXPQ

---

## 🔮 Future Enhancements

- Secure backend API gateway for Gemini integration.
- Server-side API key management using Google Secret Manager.
- Firebase Authentication and user-level access control.
- Cloud Run deployment.
- Advanced AI-powered investment insights.
- Additional local and cloud AI model integrations.
- Extended model benchmarking and evaluation.
- Public website version with shared backend services.

---

## ⚠️ Disclaimer

WealthPulse Pro is an educational and informational application.

Investment calculations are estimates based on user-provided assumptions and are not guarantees of future returns. Market prices and investment information should be independently verified before making financial decisions.

AI-generated responses may contain inaccuracies and should not be treated as financial advice.

---

## 👨‍💻 Project

**WealthPulse Pro – Mutual Funds, ETFs & Live Gold/Silver India**

Built with a combination of software engineering, AI-assisted development, and prompt-driven experimentation.
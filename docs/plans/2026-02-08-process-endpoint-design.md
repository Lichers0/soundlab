# Process Endpoint Design

## Overview

Stateless HTTP endpoint that receives user utterance text from SocketRouter, sends it to an LLM provider (OpenAI), and returns the response.

SoundLab acts as an LLM gateway — no conversation history stored here (managed by the calling service).

## Endpoint

```
POST /api/process
Content-Type: application/json
```

### Request

```json
{"text": "расскажи про погоду", "session_id": "abc123"}
```

### Response (success)

```json
{"text": "Сегодня в Москве +5, облачно"}
```

### Response (error)

```json
{"error": "llm provider error"}
```

Status codes: 200 (ok), 422 (validation), 502 (provider error), 500 (server error).

## Architecture

### Service layer

```
app/services/
  llm/
    base.rb            # Base class, defines #chat(system_prompt, user_text) → String
    openai.rb          # OpenAI implementation (gpt-4o-mini)
  process_utterance.rb # Orchestrator: reads prompt, calls provider, returns text
```

### Controller

```
app/controllers/api/process_controller.rb
```

Thin controller — validates input, calls `ProcessUtterance.call(text)`, returns JSON.

### Provider abstraction

`Llm::Base` — interface with `#chat(system_prompt, user_text)` method.

`Llm::Openai` — implementation using `ruby-openai` gem, model `gpt-4o-mini`.

New provider = new class inheriting `Llm::Base` + env variable change.

Provider selected via `ENV["LLM_PROVIDER"]` (default: `"openai"`).

### System prompt

Stored in `config/system_prompt.md` (under git). Read on each request (allows hot-reload in dev).

## Configuration

### .env (root, gitignored)

```
OPENAI_API_KEY=sk-proj-...
LLM_PROVIDER=openai
```

### Dependencies

- `ruby-openai` — OpenAI API client
- `dotenv-rails` — loads .env file

## Error handling

- **OpenAI timeout / network error** — catch, return `{"error": "llm provider error"}` 502
- **Empty `text`** — `{"error": "text is required"}` 422
- **Unknown provider** — `{"error": "unknown llm provider"}` 500
- **Missing `system_prompt.md`** — work without system prompt, log warning
- Server never crashes on LLM errors — always returns JSON

## Files to create

- `app/controllers/api/process_controller.rb`
- `app/services/llm/base.rb`
- `app/services/llm/openai.rb`
- `app/services/process_utterance.rb`
- `config/system_prompt.md`
- `.env` (gitignored)

## Files to modify

- `Gemfile` — add `ruby-openai`, `dotenv-rails`
- `config/routes.rb` — add `POST /api/process`
- `.gitignore` — add `.env`

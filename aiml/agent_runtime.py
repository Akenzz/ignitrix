"""Groq tool-calling helpers shared by the specialist agents."""

from __future__ import annotations

import json
from typing import Any, Callable

import requests
from groq import Groq

from aiml.shared import env_value


def groq_client() -> Groq | None:
    """Create a Groq client when an API key is available."""

    api_key = env_value("GROQ_API_KEY")
    if not api_key:
        return None
    return Groq(api_key=api_key)


def post_json(url: str, payload: dict[str, Any], timeout: float = 15.0) -> dict[str, Any]:
    """Send a JSON POST request and return the parsed response if possible."""

    response = requests.post(url, json=payload, timeout=timeout)
    response.raise_for_status()
    try:
        return response.json()
    except ValueError:
        return {"text": response.text}


def tool_schema(name: str, description: str, parameters: dict[str, Any]) -> dict[str, Any]:
    """Build a Groq tool schema for a single function call."""

    return {
        "type": "function",
        "function": {
            "name": name,
            "description": description,
            "parameters": parameters,
        },
    }


def run_groq_tool_loop(
    system_prompt: str,
    user_prompt: str,
    tools: list[dict[str, Any]],
    tool_map: dict[str, Callable[..., Any]],
    model: str = "llama-3.3-70b-versatile",
    max_iterations: int = 6,
) -> dict[str, Any]:
    """Run a function-calling loop and return the transcript plus tool actions."""

    client = groq_client()
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_prompt},
    ]
    reasoning_trace: list[str] = []
    actions_taken: list[dict[str, Any]] = []

    if client is None:
        return {
            "reasoning_trace": "Groq API key not configured; using deterministic fallback.",
            "actions_taken": actions_taken,
            "status": "fallback",
        }

    for _ in range(max_iterations):
        try:
            response = client.chat.completions.create(
                model=model,
                messages=messages,
                tools=tools,
                tool_choice="auto",
                temperature=0.2,
            )
        except Exception as exc:
            return {
                "reasoning_trace": f"Groq call failed; using deterministic fallback. Error: {exc}",
                "actions_taken": actions_taken,
                "status": "fallback",
            }
        message = response.choices[0].message
        content = message.content or ""
        if content:
            reasoning_trace.append(content)
            messages.append({"role": "assistant", "content": content})

        tool_calls = getattr(message, "tool_calls", None) or []
        if not tool_calls:
            return {
                "reasoning_trace": "\n".join(reasoning_trace).strip(),
                "actions_taken": actions_taken,
                "status": "completed",
            }

        messages.append({"role": "assistant", "tool_calls": tool_calls, "content": content})
        for call in tool_calls:
            function_name = call.function.name
            arguments = json.loads(call.function.arguments or "{}")
            result = tool_map[function_name](**arguments)
            actions_taken.append({"tool": function_name, "arguments": arguments, "result": result})
            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": call.id,
                    "content": json.dumps(result, default=str),
                }
            )

    return {
        "reasoning_trace": "\n".join(reasoning_trace).strip(),
        "actions_taken": actions_taken,
        "status": "max_iterations_reached",
    }

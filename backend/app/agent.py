"""
LangGraph agent for the HCP "Log Interaction" module.

The agent receives a free-text chat message from the field rep and:
  1. Classifies intent (LLM) into one of 5 tools.
  2. Extracts the structured arguments the tool needs (LLM, JSON mode).
  3. Executes the tool against the database.
  4. Returns a natural-language confirmation to the chat panel.

Tools:
  - log_interaction        : create a new interaction record from free text
  - edit_interaction        : modify an existing interaction record
  - search_interactions      : look up past interactions for an HCP
  - suggest_followups        : LLM-generated next-step suggestions
  - summarize_voice_note     : summarize a raw transcript into structured notes
"""

import json
import os
from typing import TypedDict, Optional

from dotenv import load_dotenv
from langchain_groq import ChatGroq
from langgraph.graph import StateGraph, END
from sqlalchemy.orm import Session

from . import models

load_dotenv()

GROQ_MODEL = os.getenv("GROQ_MODEL", "gemma2-9b-it")

TOOLS = [
    "log_interaction",
    "edit_interaction",
    "search_interactions",
    "suggest_followups",
    "summarize_voice_note",
]


def get_llm():
    return ChatGroq(model=GROQ_MODEL, temperature=0)


class AgentState(TypedDict):
    message: str
    intent: Optional[str]
    args: Optional[dict]
    reply: Optional[str]
    tool_used: Optional[str]
    interaction: Optional[dict]


# ---------------------------------------------------------------------------
# Node: classify intent + extract arguments in one LLM call (JSON mode)
# ---------------------------------------------------------------------------
ROUTER_PROMPT = """You are the routing brain for an HCP (Healthcare Professional) CRM logging assistant.
Given the field rep's message, decide which ONE tool applies and extract its arguments.

Tools and their argument shapes:
- log_interaction: {{"hcp_name": str, "interaction_type": str, "topics_discussed": str, "sentiment": "Positive"|"Neutral"|"Negative", "outcomes": str, "follow_up_actions": str}}
- edit_interaction: {{"interaction_id": int|null, "hcp_name": str|null, "field": str, "new_value": str}}
- search_interactions: {{"hcp_name": str|null, "keyword": str|null}}
- suggest_followups: {{"hcp_name": str|null, "context": str}}
- summarize_voice_note: {{"transcript": str}}

Respond with ONLY valid JSON, no prose, in this exact shape:
{{"intent": "<one of the 5 tool names>", "args": {{...}}}}

Message: {message}
"""


def router_node(state: AgentState) -> AgentState:
    llm = get_llm()
    prompt = ROUTER_PROMPT.format(message=state["message"])
    resp = llm.invoke(prompt)
    text = resp.content.strip()
    # Strip accidental markdown fences
    if text.startswith("```"):
        text = text.strip("`")
        text = text.replace("json\n", "", 1)
    try:
        parsed = json.loads(text)
        state["intent"] = parsed.get("intent")
        state["args"] = parsed.get("args", {})
    except json.JSONDecodeError:
        state["intent"] = "log_interaction"
        state["args"] = {"hcp_name": "Unknown", "topics_discussed": state["message"]}
    return state


# ---------------------------------------------------------------------------
# Tool nodes — each takes (state, db) and mutates state["reply"]/["interaction"]
# ---------------------------------------------------------------------------
def tool_log_interaction(state: AgentState, db: Session) -> AgentState:
    args = state["args"] or {}
    record = models.Interaction(
        hcp_name=args.get("hcp_name") or "Unknown",
        interaction_type=args.get("interaction_type") or "Meeting",
        topics_discussed=args.get("topics_discussed") or state["message"],
        sentiment=args.get("sentiment") or "Neutral",
        outcomes=args.get("outcomes") or "",
        follow_up_actions=args.get("follow_up_actions") or "",
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    state["tool_used"] = "log_interaction"
    state["interaction"] = {c.name: getattr(record, c.name) for c in record.__table__.columns}
    state["reply"] = f"Logged a new interaction with {record.hcp_name} (id {record.id}, sentiment: {record.sentiment})."
    return state


def tool_edit_interaction(state: AgentState, db: Session) -> AgentState:
    args = state["args"] or {}
    query = db.query(models.Interaction)
    record = None
    if args.get("interaction_id"):
        record = query.filter(models.Interaction.id == args["interaction_id"]).first()
    elif args.get("hcp_name"):
        record = query.filter(models.Interaction.hcp_name.ilike(f"%{args['hcp_name']}%")).order_by(
            models.Interaction.id.desc()
        ).first()

    if not record:
        state["tool_used"] = "edit_interaction"
        state["reply"] = "I couldn't find a matching interaction to edit. Try specifying the HCP name or interaction id."
        return state

    field = args.get("field")
    new_value = args.get("new_value")
    if field and hasattr(record, field) and new_value is not None:
        setattr(record, field, new_value)
        db.commit()
        db.refresh(record)
        state["reply"] = f"Updated '{field}' on interaction {record.id} ({record.hcp_name})."
    else:
        state["reply"] = "I need a valid field name and new value to edit the interaction."

    state["tool_used"] = "edit_interaction"
    state["interaction"] = {c.name: getattr(record, c.name) for c in record.__table__.columns}
    return state


def tool_search_interactions(state: AgentState, db: Session) -> AgentState:
    args = state["args"] or {}
    query = db.query(models.Interaction)
    if args.get("hcp_name"):
        query = query.filter(models.Interaction.hcp_name.ilike(f"%{args['hcp_name']}%"))
    if args.get("keyword"):
        query = query.filter(models.Interaction.topics_discussed.ilike(f"%{args['keyword']}%"))
    results = query.order_by(models.Interaction.id.desc()).limit(5).all()

    state["tool_used"] = "search_interactions"
    if not results:
        state["reply"] = "No matching interactions found."
    else:
        summary = "; ".join(f"#{r.id} {r.hcp_name} ({r.date or 'n/a'}, {r.sentiment})" for r in results)
        state["reply"] = f"Found {len(results)} interaction(s): {summary}"
    return state


def tool_suggest_followups(state: AgentState, db: Session) -> AgentState:
    args = state["args"] or {}
    llm = get_llm()
    prompt = (
        "You are assisting a pharma field rep. Based on this context about an HCP interaction, "
        "suggest 2-3 concise, actionable follow-up tasks as a plain bulleted list.\n\n"
        f"HCP: {args.get('hcp_name', 'unknown')}\n"
        f"Context: {args.get('context', state['message'])}"
    )
    resp = llm.invoke(prompt)
    state["tool_used"] = "suggest_followups"
    state["reply"] = resp.content.strip()
    return state


def tool_summarize_voice_note(state: AgentState, db: Session) -> AgentState:
    args = state["args"] or {}
    transcript = args.get("transcript") or state["message"]
    llm = get_llm()
    prompt = (
        "Summarize this HCP interaction voice-note transcript into 3 short structured fields: "
        "Topics Discussed, Sentiment (Positive/Neutral/Negative), Outcomes. "
        "Respond as plain text with those three labels.\n\n"
        f"Transcript: {transcript}"
    )
    resp = llm.invoke(prompt)
    state["tool_used"] = "summarize_voice_note"
    state["reply"] = resp.content.strip()
    return state


TOOL_FUNCS = {
    "log_interaction": tool_log_interaction,
    "edit_interaction": tool_edit_interaction,
    "search_interactions": tool_search_interactions,
    "suggest_followups": tool_suggest_followups,
    "summarize_voice_note": tool_summarize_voice_note,
}


def build_graph(db: Session):
    """Build a fresh LangGraph StateGraph bound to this request's db session."""
    graph = StateGraph(AgentState)
    graph.add_node("router", router_node)

    for name, func in TOOL_FUNCS.items():
        # bind db via closure
        graph.add_node(name, lambda state, f=func: f(state, db))

    graph.set_entry_point("router")
    graph.add_conditional_edges("router", lambda state: state["intent"] if state["intent"] in TOOLS else "log_interaction")
    for name in TOOLS:
        graph.add_edge(name, END)

    return graph.compile()


def run_agent(message: str, db: Session) -> AgentState:
    app_graph = build_graph(db)
    initial_state: AgentState = {
        "message": message,
        "intent": None,
        "args": None,
        "reply": None,
        "tool_used": None,
        "interaction": None,
    }
    return app_graph.invoke(initial_state)

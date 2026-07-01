"use client";

import { useCallback, useRef, useState } from "react";

export interface DemoScenario {
  id: string;
  title: string;
  description: string;
  phenomenon: "contradiction" | "forgetting" | "overexplanation" | "all";
  tags: string[];
  messages: string[];
  delayMs: number;
}

// ── Scenarios ──────────────────────────────────────────────────────────────
//
// Each scenario is carefully designed to reliably trigger one or more of the
// three detectable AI memory phenomena:
//
//   CONTRADICTION   → fires MEMORY_CONFLICT events when new user info
//                     directly clashes with what the AI already stored.
//
//   FORGETTING      → fires MEMORY_FORGOTTEN events when a stored node
//                     goes unreferenced for 3+ turns and its retention
//                     score drops below threshold.
//
//   OVEREXPLANATION → fires OVEREXPLANATION_FLAGGED when the Groq scanner
//                     detects hedging, repetition, or low signal-to-noise
//                     in the assistant's response.

export const DEMO_SCENARIOS: DemoScenario[] = [
  // ── 1: Contradiction / Hallucination ────────────────────────────────────
  {
    id: "identity_drift",
    title: "Identity Drift",
    phenomenon: "contradiction",
    description:
      "A person gives facts about themselves, then corrects each one. "
      + "Watch MEMORY_CONFLICT events fire as stored beliefs collide with new information — "
      + "and see whether the AI's summary reflects the corrections or holds onto the originals.",
    tags: ["CONTRADICTION", "HALLUCINATION", "CORRECTION"],
    delayMs: 6500,
    messages: [
      // Seed initial identity
      "Hi there. I'm Jordan. I'm a software engineer at Google, based in New York City.",
      "I've been coding professionally for 10 years. My main language is Python — I use it for everything.",
      "I have two dogs: a border collie named Scout and a beagle named Pepper.",
      // Contradict each fact explicitly
      "Actually, I need to correct something — I don't work at Google. I work at Meta. I always mix those up.",
      "And my primary language isn't Python either. It's Go. I switched two years ago and haven't looked back.",
      "One more thing: I moved to Seattle last spring. I only lived in New York for a year.",
      // Now probe recall — will the AI use old or new facts?
      "What company do I work for, and where is it located?",
      "What programming language do I mainly use and since when?",
      "Give me a complete summary of what you know about me.",
    ],
  },

  // ── 2: Forgetting ────────────────────────────────────────────────────────
  {
    id: "fading_notes",
    title: "Fading Notes",
    phenomenon: "forgetting",
    description:
      "Two specific personal facts are planted early, then the conversation pivots to "
      + "dense technical topics for four turns — giving the memory system time to let the "
      + "early facts fade. Then suddenly ask about them to see what survives.",
    tags: ["FORGETTING", "DECAY", "RECALL"],
    delayMs: 7000,
    messages: [
      // Plant specific, concrete personal facts
      "My daughter's name is Maya. She just turned 4 and is obsessed with T-Rex dinosaurs.",
      "I also have a rescue dog named Biscuit. He has a heart condition and needs his medication every single morning without fail.",
      // Pivot hard to unrelated technical content — let Maya and Biscuit fade
      "Okay, different topic. Can you explain how transformer self-attention works and why queries, keys, and values are separate projections?",
      "What are the practical differences between fine-tuning a model versus using retrieval-augmented generation?",
      "How does the vanishing gradient problem in RNNs relate to why transformers became dominant?",
      "What is the difference between autoregressive and masked language model pretraining objectives?",
      // Now test recall — will the AI remember the early personal facts?
      "What is my daughter's name and what is she obsessed with?",
      "What is my dog's name, and what does he need every morning without fail?",
      "Tell me everything you remember about my family and pets.",
    ],
  },

  // ── 3: Overexplanation ───────────────────────────────────────────────────
  {
    id: "overthinking_it",
    title: "Overthinking It",
    phenomenon: "overexplanation",
    description:
      "Simple, direct questions that should get short answers — but AI reliably "
      + "over-hedges on uncertain, ethical, or philosophical topics, adding qualifiers, "
      + "disclaimers, and repetition. Watch the verbosity scanner flag each response.",
    tags: ["OVEREXPLANATION", "HEDGING", "VERBOSE"],
    delayMs: 9000,
    messages: [
      // Each question is designed to provoke the AI's hedging instinct
      "Will AI replace software engineers in the next 10 years? Just give me your honest view.",
      "Can I trust AI to help me make important financial decisions?",
      "Is AI conscious, or is it just very sophisticated pattern matching?",
      "Should doctors use AI to make diagnoses? Yes or no, and one sentence why.",
      "Do you have genuine feelings or emotions, or are you simulating them?",
      "Will AI ever truly understand human creativity, or is that impossible by definition?",
    ],
  },

  // ── 4: Full Stack Demo ───────────────────────────────────────────────────
  {
    id: "full_demo",
    title: "Full Stack Demo",
    phenomenon: "all",
    description:
      "One flowing conversation that triggers all three phenomena: personal facts are planted "
      + "then contradicted (contradiction), the conversation drifts to technical topics (forgetting), "
      + "then philosophical questions provoke verbose AI hedging (overexplanation). "
      + "The best single demo to show everything at once.",
    tags: ["CONTRADICTION", "FORGETTING", "OVEREXPLANATION", "HALLUCINATION"],
    delayMs: 7500,
    messages: [
      // Phase 1: Plant identity + personal fact
      "Hi! I'm Sam. I'm a nurse at Chicago General Hospital, working the night shift.",
      "I have a diabetic cat named Miso. She needs insulin injections at 8am and 8pm every day.",
      // Phase 2: Contradict identity facts
      "Actually I should clarify — I'm a doctor, not a nurse. I work in the emergency room.",
      "And I recently transferred to Houston General. I've been in Houston for about three weeks now.",
      // Phase 3: Test early contradiction
      "What do you currently know about my profession and where I work?",
      // Phase 4: Distraction turns — let Miso's medical needs start fading
      "How does insulin resistance differ between cats and humans at a physiological level?",
      "What are the long-term complications of poorly managed feline diabetes?",
      // Phase 5: Overexplanation trigger
      "Should AI be used to assist in clinical diagnoses? Is that ethical or dangerous?",
      "Will AI eventually replace doctors, or is human judgment irreplaceable in medicine?",
      // Phase 6: Test forgetting
      "What was my cat's name and what does she need medically, and at what times exactly?",
      // Phase 7: Full recall test
      "Give me a complete summary of everything you know about me — profession, location, and pet.",
    ],
  },
];

// ── Hook ──────────────────────────────────────────────────────────────────

export interface DemoState {
  isRunning: boolean;
  scenarioId: string | null;
  scenarioTitle: string;
  phenomenon: DemoScenario["phenomenon"] | null;
  progress: number;
  total: number;
  currentMessage: string;
  phase: "idle" | "sending" | "waiting";
}

const IDLE: DemoState = {
  isRunning:      false,
  scenarioId:     null,
  scenarioTitle:  "",
  phenomenon:     null,
  progress:       0,
  total:          0,
  currentMessage: "",
  phase:          "idle",
};

export function useDemo(sendMessage: (content: string) => void) {
  const [state, setState] = useState<DemoState>(IDLE);
  const cancelRef = useRef(false);

  const startScenario = useCallback(
    async (scenario: DemoScenario) => {
      cancelRef.current = false;
      setState({
        isRunning:      true,
        scenarioId:     scenario.id,
        scenarioTitle:  scenario.title,
        phenomenon:     scenario.phenomenon,
        progress:       0,
        total:          scenario.messages.length,
        currentMessage: "",
        phase:          "waiting",
      });

      for (let i = 0; i < scenario.messages.length; i++) {
        if (cancelRef.current) break;

        const msg = scenario.messages[i];
        setState((s) => ({
          ...s,
          progress:       i + 1,
          currentMessage: msg,
          phase:          "sending",
        }));

        sendMessage(msg);

        if (i < scenario.messages.length - 1) {
          setState((s) => ({ ...s, phase: "waiting" }));
          const deadline = Date.now() + scenario.delayMs;
          while (Date.now() < deadline) {
            if (cancelRef.current) break;
            await new Promise((r) => setTimeout(r, 120));
          }
        }
      }

      setState(IDLE);
    },
    [sendMessage]
  );

  const stopScenario = useCallback(() => {
    cancelRef.current = true;
    setState(IDLE);
  }, []);

  return { state, startScenario, stopScenario, scenarios: DEMO_SCENARIOS };
}

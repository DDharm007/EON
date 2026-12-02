# EON — The Internet of Agents: 30-Minute Autonomous Civilization Experiment

**Prepared for Presentation on Kerovin**  
**Experiment Run ID:** `eon-run-2026-12-02T08-32-51-921Z`  
**Execution Window:** 2026-12-02T08:32:52.040Z to 2026-12-02T09:02:51.777Z  
**Backend Architecture:** Unified EON Simulation Engine + `/api/brain` Proxy + Isolated 1-to-1 Sub-Agent Monitoring System

---

## A. Experiment Overview

### What EON Is
EON ("The Internet of Agents") is a continuous digital civilization simulation where autonomous software agents inhabit an untamed environment. Each agent begins as an inexperienced individual with no pre-loaded map of food, water, tools, fire, or predators. Every agent perceives only what enters its local field of view, remembers places and outcomes from its own personal experience, communicates using simple learned signals, forms trust relationships, cooperates or competes, reproduces when biological and social conditions allow, and faces real survival risks including hunger, thirst, toxins, storms, and predators.

### What Was Tested
This experiment tested two integrated systems together over a full, uninterrupted **30-minute real-time run**:
1. **End-to-End Backend Execution**: Whether EON's unified simulation backend (`SimulationEngine`, `HybridAgentBrain`, `/api/brain` capability probing, `InteractionSystem`, `WildlifeSystem`, `WorldPhysics`, and persistent event storage) runs continuously without stalling, resetting, or artificial intervention.
2. **One-to-One Sub-Agent Monitoring**: Whether assigning a strictly isolated, dedicated observer sub-agent to every single agent—both initial founders and any newborns created mid-simulation—accurately records complete individual lifecycles without altering agent behavior or leaking private records across monitors.

### Duration & Timing
- **Real Execution Duration**: **30.00 minutes** (1800.1 real seconds at `1x` real-time pacing).
- **Simulated World Duration**: **30.00 simulation minutes** (1800.0 sim seconds), spanning **Day 1 06:00** to **Day 2 12:00** (30 in-world hours across dawn, day, dusk, night, and the following morning).

### Starting Conditions (Civilization Time 00:00)
- **Random Seed**: `4021`
- **Initial Population**: 2 founding agents (Kai [`kai`], Ara [`ara`]), each starting with zero tools, zero controlled fire, zero shared vocabulary, and empty experiential belief tables.
- **Starting Environment**: 263 active world landmarks/resources, 131 total edible resource units, 50 water access units, 9 prey animals, and 3 predators.
- **Cognitive Backend Mode**: HybridAgentBrain connected to /api/brain; server capability probe confirmed zero external LLM API keys configured (hasGemini=false, hasGroq=false, hasOpenRouter=false, hasCloudflareAi=false), so 100% of agent decisions ran authentically on EON's local EmergentAgentBrain experiential utility engine without fabricated LLM calls.

---

## B. Civilization Statistics

> **Measurement Note**: Counts below are **directly observed** from persisted backend logs and monitor dossiers unless explicitly marked as a **calculated statistic** or **Not measured**.

| Metric | Value | Category |
|---|---:|---|
| Starting Population | 2 | Directly observed |
| Ending Population | 8 | Directly observed |
| Total Unique Agents Tracked | 14 | Directly observed |
| Total Births | 12 | Directly observed |
| Total Deaths | 6 | Directly observed |
| Net Population Change | +6 | Calculated statistic |
| Survival Rate | 57.1% (8/14) | Calculated statistic |
| Average Final Agent Age (sim seconds / minutes) | 928.5s (15.47m) | Calculated statistic |
| Total Decisions / Behavior Transitions | 3712 | Directly observed |
| Total Completed Actions | 2141 | Directly observed |
| Total Cancelled Actions | 50 | Directly observed |
| Food Consumption Successes | 189 | Directly observed |
| Water Drinking Successes | 93 | Directly observed |
| Poisoning / Toxin Events | 23 | Directly observed |
| Failed Consumption Attempts | 228 | Directly observed |
| Tools Crafted | 0 | Directly observed |
| Campfires Ignited | 1 | Directly observed |
| Shelters Built | 5 | Directly observed |
| Prey Hunts Succeeded | 4 | Directly observed |
| Predators Deterred | 0 | Directly observed |
| Predator / Wildlife Maulings | 119 | Directly observed |
| Vocal Signals Sent | 1649 | Directly observed |
| Cooperation Events Recorded | 45 | Directly observed |
| Conflict / Danger Encounters | 142 | Directly observed |
| Pair-Bonding / Reproduction Attempts | 38 | Directly observed |
| Unique Learned Concepts at End (Living Agents) | 116 | Calculated from living agent state |
| Ending Weather & Day Phase | Clear Skies (Afternoon) | Directly observed |
| Numeric Intelligence Score (IQ) | Not measured | Not supported as scalar field |

### Checkpoint Progression (Continuous Run — Zero Resets)

| Checkpoint | Real Elapsed | World Clock | Alive Pop | Births | Deaths | Edible Units | Active Fires | Tools | Monitors Created |
|---|---:|---|---:|---:|---:|---:|---:|---:|---|
| 00:00 | 0.0s | Day 1 06:00 | 2 | 0 | 0 | 131 | 0 | 0 | 2 (1:1 OK) |
| 05:00 | 300.1s | Day 1 11:00 | 3 | 1 | 0 | 134 | 0 | 0 | 3 (1:1 OK) |
| 10:00 | 600.0s | Day 1 16:00 | 5 | 3 | 0 | 129 | 0 | 0 | 5 (1:1 OK) |
| 15:00 | 900.0s | Day 1 21:00 | 9 | 8 | 1 | 117 | 0 | 0 | 10 (1:1 OK) |
| 20:00 | 1200.0s | Day 2 02:00 | 10 | 10 | 2 | 126.2 | 0 | 0 | 12 (1:1 OK) |
| 25:00 | 1500.0s | Day 2 07:00 | 10 | 11 | 3 | 120 | 0 | 0 | 13 (1:1 OK) |
| 30:00 | 1800.0s | Day 2 12:00 | 8 | 12 | 6 | 121 | 1 | 0 | 14 (1:1 OK) |

### Resource Availability Snapshot (Start vs. End)
- **At 00:00**: 131 edible units, 50 water units, 29 stone/flint units, 42 wood/leaf units, 0 fires, 5 natural leaf/cave shelters, 12 wild animals.
- **At 30:00**: 121 edible units, 50 water units, 29 stone/flint units, 41 wood/leaf units, 1 active fires, 10 shelters, 11 wild animals (8 prey, 3 predators).

---

## C. Individual Agent Observations

Every agent below was tracked continuously from initialization or birth until death or the 30:00 completion mark by its own dedicated observer sub-agent.

#### Kai (`kai` / HOM-01) — Dedicated Monitor: `mon-kai`
- **Profile**: Male, Generation 1, Archetype: *Curious Forager*
- **Lineage**: Founding generation (no simulated parents); Offspring: Taru (`taru`), Koda (`koda`)
- **Lifecycle Span**: Entered at 00:00 (2026-12-02T08:32:52.040Z) · Final Status: **Survived to end of experiment (Health 100.0/100, Energy 72.4/100)**
- **Behavior & Decisions**: 431 behavior transitions observed across 295 completed actions and 2 cancelled actions.
- **Survival & Resources**: Nourished 31 times, drank water 15 times, food/resource failures 23, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 1; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 50 (44 experiential beliefs, 27 learned concept-word associations).
- **Social & Conflict**: Sent 248 vocal signals, received 229; Cooperation events: 6; Conflicts/maulings: 41 (39 maulings); Social trust bonds: Ara (`ara`): 100%, Taru (`taru`): 100%, Nala (`nala`): 100%, Zuri (`zuri`): 100%, Nala (`nala-3`): 100%, Koda (`koda-4`): 18%, Koda (`koda`): 4%, Zuri (`zuri-5`): 14%, Koda (`koda-8`): 100%, Nala (`nala-7`): 14%.
- **Monitoring Record Count**: 2010 event records and 181 vital samples preserved.

#### Ara (`ara` / HOM-02) — Dedicated Monitor: `mon-ara`
- **Profile**: Female, Generation 1, Archetype: *Observant Gatherer*
- **Lineage**: Founding generation (no simulated parents); Offspring: Taru (`taru`), Nala (`nala`), Zuri (`zuri`), Taru (`taru-2`)
- **Lifecycle Span**: Entered at 00:00 (2026-12-02T08:32:52.040Z) · Final Status: **Died at 13:14 (predator wounds)**
- **Behavior & Decisions**: 308 behavior transitions observed across 143 completed actions and 0 cancelled actions.
- **Survival & Resources**: Nourished 16 times, drank water 10 times, food/resource failures 6, toxin poisonings 0.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 22 (15 experiential beliefs, 13 learned concept-word associations).
- **Social & Conflict**: Sent 128 vocal signals, received 85; Cooperation events: 1; Conflicts/maulings: 24 (24 maulings); Social trust bonds: Kai (`kai`): 100%, Taru (`taru`): 100%, Nala (`nala`): 74%, Zuri (`zuri`): 28%, Taru (`taru-2`): 14%.
- **Monitoring Record Count**: 1013 event records and 81 vital samples preserved.

#### Taru (`taru` / HOM-03) — Dedicated Monitor: `mon-taru`
- **Profile**: Male, Generation 2, Archetype: *Keen Stone-Knapper*
- **Lineage**: Parents: Ara (`ara`) (mother) & Kai (`kai`) (father); Offspring: Nala (`nala`), Zuri (`zuri`), Taru (`taru-2`), Koda (`koda-4`), Taru (`taru-6`)
- **Lifecycle Span**: Entered at 00:53 (2026-12-02T08:33:44.841Z) · Final Status: **Died at 20:23 (old age)**
- **Behavior & Decisions**: 189 behavior transitions observed across 199 completed actions and 2 cancelled actions.
- **Survival & Resources**: Nourished 18 times, drank water 10 times, food/resource failures 18, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 1; Hunts succeeded: 1; Predators deterred: 0; Learned concepts: 44 (52 experiential beliefs, 21 learned concept-word associations).
- **Social & Conflict**: Sent 134 vocal signals, received 129; Cooperation events: 5; Conflicts/maulings: 14 (12 maulings); Social trust bonds: Kai (`kai`): 100%, Ara (`ara`): 100%, Nala (`nala`): 100%, Koda (`koda`): 100%, Zuri (`zuri`): 14%, Taru (`taru-2`): 14%, Taru (`taru-6`): 14%, Nala (`nala-7`): 14%.
- **Monitoring Record Count**: 1159 event records and 118 vital samples preserved.

#### Nala (`nala` / HOM-04) — Dedicated Monitor: `mon-nala`
- **Profile**: Female, Generation 2, Archetype: *Nimble Climber*
- **Lineage**: Parents: Ara (`ara`) (mother) & Taru (`taru`) (father); Offspring: Koda (`koda`), Nala (`nala-3`), Koda (`koda-4`), Taru (`taru-6`)
- **Lifecycle Span**: Entered at 07:57 (2026-12-02T08:40:48.852Z) · Final Status: **Died at 27:27 (old age)**
- **Behavior & Decisions**: 217 behavior transitions observed across 212 completed actions and 7 cancelled actions.
- **Survival & Resources**: Nourished 14 times, drank water 13 times, food/resource failures 28, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 1; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 43 (37 experiential beliefs, 25 learned concept-word associations).
- **Social & Conflict**: Sent 175 vocal signals, received 168; Cooperation events: 4; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Ara (`ara`): 74%, Kai (`kai`): 100%, Taru (`taru`): 100%, Koda (`koda`): 100%, Koda (`koda-4`): 100%, Nala (`nala-7`): 100%.
- **Monitoring Record Count**: 1304 event records and 118 vital samples preserved.

#### Koda (`koda` / HOM-05) — Dedicated Monitor: `mon-koda`
- **Profile**: Male, Generation 3, Archetype: *Sturdy Defender*
- **Lineage**: Parents: Nala (`nala`) (mother) & Kai (`kai`) (father); Offspring: Nala (`nala-3`), Zuri (`zuri-5`), Nala (`nala-7`), Koda (`koda-8`), Zuri (`zuri-9`)
- **Lifecycle Span**: Entered at 09:54 (2026-12-02T08:42:45.845Z) · Final Status: **Died at 29:24 (old age)**
- **Behavior & Decisions**: 180 behavior transitions observed across 198 completed actions and 0 cancelled actions.
- **Survival & Resources**: Nourished 16 times, drank water 8 times, food/resource failures 23, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 1; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 45 (42 experiential beliefs, 29 learned concept-word associations).
- **Social & Conflict**: Sent 169 vocal signals, received 191; Cooperation events: 10; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Taru (`taru`): 100%, Kai (`kai`): 4%, Nala (`nala`): 100%, Zuri (`zuri`): 100%, Nala (`nala-3`): 100%, Koda (`koda-4`): 100%, Koda (`koda-8`): 100%.
- **Monitoring Record Count**: 1249 event records and 118 vital samples preserved.

#### Zuri (`zuri` / HOM-06) — Dedicated Monitor: `mon-zuri`
- **Profile**: Female, Generation 2, Archetype: *Curious Tracker*
- **Lineage**: Parents: Ara (`ara`) (mother) & Taru (`taru`) (father); Offspring: Zuri (`zuri-5`), Koda (`koda-8`), Zuri (`zuri-9`)
- **Lifecycle Span**: Entered at 10:05 (2026-12-02T08:42:56.898Z) · Final Status: **Died at 29:31 (old age)**
- **Behavior & Decisions**: 184 behavior transitions observed across 201 completed actions and 6 cancelled actions.
- **Survival & Resources**: Nourished 14 times, drank water 7 times, food/resource failures 21, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 45 (35 experiential beliefs, 26 learned concept-word associations).
- **Social & Conflict**: Sent 161 vocal signals, received 129; Cooperation events: 5; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Ara (`ara`): 28%, Kai (`kai`): 100%, Koda (`koda`): 100%, Taru (`taru`): 14%, Nala (`nala-3`): 100%, Nala (`nala`): 4%, Zuri (`zuri-5`): 28%, Nala (`nala-7`): 100%.
- **Monitoring Record Count**: 1165 event records and 118 vital samples preserved.

#### Taru (`taru-2` / HOM-07) — Dedicated Monitor: `mon-taru-2`
- **Profile**: Male, Generation 2, Archetype: *Keen Stone-Knapper*
- **Lineage**: Parents: Ara (`ara`) (mother) & Taru (`taru`) (father); Offspring: None
- **Lifecycle Span**: Entered at 12:14 (2026-12-02T08:45:05.416Z) · Final Status: **Died at 16:15 (predator wounds)**
- **Behavior & Decisions**: 1358 behavior transitions observed across 11 completed actions and 0 cancelled actions.
- **Survival & Resources**: Nourished 3 times, drank water 0 times, food/resource failures 2, toxin poisonings 1.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 6 (11 experiential beliefs, 0 learned concept-word associations).
- **Social & Conflict**: Sent 3 vocal signals, received 2; Cooperation events: 0; Conflicts/maulings: 42 (41 maulings); Social trust bonds: Ara (`ara`): 14%, Zuri (`zuri`): 4%, Taru (`taru`): 14%.
- **Monitoring Record Count**: 1453 event records and 26 vital samples preserved.

#### Nala (`nala-3` / HOM-08) — Dedicated Monitor: `mon-nala-3`
- **Profile**: Female, Generation 3, Archetype: *Nimble Climber*
- **Lineage**: Parents: Nala (`nala`) (mother) & Koda (`koda`) (father); Offspring: Nala (`nala-7`)
- **Lifecycle Span**: Entered at 12:26 (2026-12-02T08:45:17.680Z) · Final Status: **Survived to end of experiment (Health 100.0/100, Energy 78.3/100)**
- **Behavior & Decisions**: 182 behavior transitions observed across 183 completed actions and 5 cancelled actions.
- **Survival & Resources**: Nourished 18 times, drank water 6 times, food/resource failures 14, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 40 (34 experiential beliefs, 23 learned concept-word associations).
- **Social & Conflict**: Sent 168 vocal signals, received 191; Cooperation events: 2; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Kai (`kai`): 100%, Nala (`nala`): 4%, Koda (`koda`): 100%, Zuri (`zuri`): 100%, Zuri (`zuri-5`): 100%, Taru (`taru-6`): 100%, Nala (`nala-7`): 14%.
- **Monitoring Record Count**: 1198 event records and 107 vital samples preserved.

#### Koda (`koda-4` / HOM-09) — Dedicated Monitor: `mon-koda-4`
- **Profile**: Male, Generation 3, Archetype: *Sturdy Defender*
- **Lineage**: Parents: Nala (`nala`) (mother) & Taru (`taru`) (father); Offspring: None
- **Lifecycle Span**: Entered at 14:34 (2026-12-02T08:47:26.025Z) · Final Status: **Survived to end of experiment (Health 79.9/100, Energy 82.0/100)**
- **Behavior & Decisions**: 170 behavior transitions observed across 157 completed actions and 8 cancelled actions.
- **Survival & Resources**: Nourished 12 times, drank water 5 times, food/resource failures 15, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 35 (35 experiential beliefs, 18 learned concept-word associations).
- **Social & Conflict**: Sent 120 vocal signals, received 103; Cooperation events: 7; Conflicts/maulings: 3 (1 maulings); Social trust bonds: Nala (`nala`): 100%, Kai (`kai`): 22%, Koda (`koda`): 100%, Zuri (`zuri-5`): 100%, Nala (`nala-7`): 14%.
- **Monitoring Record Count**: 884 event records and 94 vital samples preserved.

#### Zuri (`zuri-5` / HOM-10) — Dedicated Monitor: `mon-zuri-5`
- **Profile**: Female, Generation 3, Archetype: *Curious Tracker*
- **Lineage**: Parents: Zuri (`zuri`) (mother) & Koda (`koda`) (father); Offspring: None
- **Lifecycle Span**: Entered at 14:40 (2026-12-02T08:47:32.190Z) · Final Status: **Survived to end of experiment (Health 86.5/100, Energy 80.5/100)**
- **Behavior & Decisions**: 155 behavior transitions observed across 163 completed actions and 10 cancelled actions.
- **Survival & Resources**: Nourished 14 times, drank water 6 times, food/resource failures 20, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 37 (39 experiential beliefs, 17 learned concept-word associations).
- **Social & Conflict**: Sent 106 vocal signals, received 89; Cooperation events: 2; Conflicts/maulings: 4 (2 maulings); Social trust bonds: Nala (`nala-3`): 100%, Zuri (`zuri`): 32%, Koda (`koda-4`): 100%, Kai (`kai`): 14%, Nala (`nala-7`): 14%, Zuri (`zuri-9`): 14%.
- **Monitoring Record Count**: 904 event records and 93 vital samples preserved.

#### Taru (`taru-6` / HOM-11) — Dedicated Monitor: `mon-taru-6`
- **Profile**: Male, Generation 3, Archetype: *Keen Stone-Knapper*
- **Lineage**: Parents: Nala (`nala`) (mother) & Taru (`taru`) (father); Offspring: None
- **Lifecycle Span**: Entered at 16:46 (2026-12-02T08:49:38.271Z) · Final Status: **Survived to end of experiment (Health 76.0/100, Energy 56.2/100)**
- **Behavior & Decisions**: 110 behavior transitions observed across 138 completed actions and 1 cancelled actions.
- **Survival & Resources**: Nourished 13 times, drank water 4 times, food/resource failures 21, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 1; Hunts succeeded: 1; Predators deterred: 0; Learned concepts: 36 (55 experiential beliefs, 14 learned concept-word associations).
- **Social & Conflict**: Sent 81 vocal signals, received 82; Cooperation events: 2; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Taru (`taru`): 14%, Nala (`nala`): 4%, Nala (`nala-7`): 100%, Nala (`nala-3`): 100%, Koda (`koda-8`): 28%, Zuri (`zuri-9`): 28%.
- **Monitoring Record Count**: 732 event records and 81 vital samples preserved.

#### Nala (`nala-7` / HOM-12) — Dedicated Monitor: `mon-nala-7`
- **Profile**: Female, Generation 4, Archetype: *Nimble Climber*
- **Lineage**: Parents: Nala (`nala-3`) (mother) & Koda (`koda`) (father); Offspring: None
- **Lifecycle Span**: Entered at 16:50 (2026-12-02T08:49:41.975Z) · Final Status: **Survived to end of experiment (Health 90.9/100, Energy 77.7/100)**
- **Behavior & Decisions**: 127 behavior transitions observed across 137 completed actions and 3 cancelled actions.
- **Survival & Resources**: Nourished 10 times, drank water 4 times, food/resource failures 20, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 30 (29 experiential beliefs, 15 learned concept-word associations).
- **Social & Conflict**: Sent 103 vocal signals, received 77; Cooperation events: 0; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Zuri (`zuri`): 100%, Nala (`nala-3`): 22%, Taru (`taru-6`): 100%, Nala (`nala`): 100%, Taru (`taru`): 14%, Zuri (`zuri-5`): 14%, Kai (`kai`): 14%, Koda (`koda-8`): 14%, Koda (`koda-4`): 14%.
- **Monitoring Record Count**: 768 event records and 80 vital samples preserved.

#### Koda (`koda-8` / HOM-13) — Dedicated Monitor: `mon-koda-8`
- **Profile**: Male, Generation 3, Archetype: *Sturdy Defender*
- **Lineage**: Parents: Zuri (`zuri`) (mother) & Koda (`koda`) (father); Offspring: None
- **Lifecycle Span**: Entered at 21:05 (2026-12-02T08:53:57.043Z) · Final Status: **Survived to end of experiment (Health 100.0/100, Energy 83.4/100)**
- **Behavior & Decisions**: 77 behavior transitions observed across 84 completed actions and 4 cancelled actions.
- **Survival & Resources**: Nourished 10 times, drank water 3 times, food/resource failures 11, toxin poisonings 2.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 0; Hunts succeeded: 2; Predators deterred: 0; Learned concepts: 33 (31 experiential beliefs, 15 learned concept-word associations).
- **Social & Conflict**: Sent 50 vocal signals, received 31; Cooperation events: 1; Conflicts/maulings: 2 (0 maulings); Social trust bonds: Kai (`kai`): 100%, Nala (`nala`): 4%, Koda (`koda`): 100%, Taru (`taru-6`): 28%, Nala (`nala-7`): 14%.
- **Monitoring Record Count**: 491 event records and 55 vital samples preserved.

#### Zuri (`zuri-9` / HOM-14) — Dedicated Monitor: `mon-zuri-9`
- **Profile**: Female, Generation 3, Archetype: *Curious Tracker*
- **Lineage**: Parents: Zuri (`zuri`) (mother) & Koda (`koda`) (father); Offspring: None
- **Lifecycle Span**: Entered at 28:11 (2026-12-02T09:01:02.573Z) · Final Status: **Survived to end of experiment (Health 76.3/100, Energy 56.8/100)**
- **Behavior & Decisions**: 24 behavior transitions observed across 20 completed actions and 2 cancelled actions.
- **Survival & Resources**: Nourished 0 times, drank water 2 times, food/resource failures 6, toxin poisonings 0.
- **Achievements & Capabilities**: Tools crafted: 0; Fires ignited: 0; Shelters built: 1; Hunts succeeded: 0; Predators deterred: 0; Learned concepts: 6 (18 experiential beliefs, 1 learned concept-word association).
- **Social & Conflict**: Sent 3 vocal signals, received 2; Cooperation events: 0; Conflicts/maulings: 0 (0 maulings); Social trust bonds: Zuri (`zuri-5`): 14%, Zuri (`zuri`): 4%, Taru (`taru-6`): 28%.
- **Monitoring Record Count**: 97 event records and 12 vital samples preserved.

---

## D. Birth and Reproduction Analysis

- **Total Births Observed**: 12
- **Parents Who Reproduced**: Kai (`kai`, 2 offspring), Ara (`ara`, 4 offspring), Taru (`taru`, 5 offspring), Nala (`nala`, 4 offspring), Koda (`koda`, 5 offspring), Zuri (`zuri`, 3 offspring), Nala (`nala-3`, 1 offspring)
- **Gestation & Pair-Bonding Events**: 38 bonding observations recorded by monitors.

| Newborn ID & Name | Generation | Sim Time Born | Real Timestamp | Mother | Father | Monitor Assignment |
|---|---:|---|---|---|---|---|
| `taru` (Taru) | Gen 2 | 00:53 | 2026-12-02T08:33:44.841Z | Ara (`ara`) | Kai (`kai`) | `mon-taru` (Auto-created) |
| `nala` (Nala) | Gen 2 | 07:57 | 2026-12-02T08:40:48.852Z | Ara (`ara`) | Taru (`taru`) | `mon-nala` (Auto-created) |
| `koda` (Koda) | Gen 3 | 09:54 | 2026-12-02T08:42:45.845Z | Nala (`nala`) | Kai (`kai`) | `mon-koda` (Auto-created) |
| `zuri` (Zuri) | Gen 2 | 10:05 | 2026-12-02T08:42:56.898Z | Ara (`ara`) | Taru (`taru`) | `mon-zuri` (Auto-created) |
| `taru-2` (Taru) | Gen 2 | 12:14 | 2026-12-02T08:45:05.416Z | Ara (`ara`) | Taru (`taru`) | `mon-taru-2` (Auto-created) |
| `nala-3` (Nala) | Gen 3 | 12:26 | 2026-12-02T08:45:17.680Z | Nala (`nala`) | Koda (`koda`) | `mon-nala-3` (Auto-created) |
| `koda-4` (Koda) | Gen 3 | 14:34 | 2026-12-02T08:47:26.025Z | Nala (`nala`) | Taru (`taru`) | `mon-koda-4` (Auto-created) |
| `zuri-5` (Zuri) | Gen 3 | 14:40 | 2026-12-02T08:47:32.190Z | Zuri (`zuri`) | Koda (`koda`) | `mon-zuri-5` (Auto-created) |
| `taru-6` (Taru) | Gen 3 | 16:46 | 2026-12-02T08:49:38.271Z | Nala (`nala`) | Taru (`taru`) | `mon-taru-6` (Auto-created) |
| `nala-7` (Nala) | Gen 4 | 16:50 | 2026-12-02T08:49:41.975Z | Nala (`nala-3`) | Koda (`koda`) | `mon-nala-7` (Auto-created) |
| `koda-8` (Koda) | Gen 3 | 21:05 | 2026-12-02T08:53:57.043Z | Zuri (`zuri`) | Koda (`koda`) | `mon-koda-8` (Auto-created) |
| `zuri-9` (Zuri) | Gen 3 | 28:11 | 2026-12-02T09:01:02.573Z | Zuri (`zuri`) | Koda (`koda`) | `mon-zuri-9` (Auto-created) |

All 12 newborn agent(s) automatically received a unique persistent Agent ID and an isolated monitoring sub-agent at the exact moment of birth without pausing or resetting the simulation.

---

## E. Social and Behavioral Analysis

- **Cooperation & Mutual Aid**: Monitors logged **45 cooperation observations**, including food/item sharing, pair-bonding, and multi-agent encounters when peers stood nearby during hunting or predator defense.
- **Competition & Resource Dynamics**: Agents competed organically for finite nearby foraging patches (fruit trees, tubers, nuts, mushrooms) and exclusive resting shelters. When a target was already claimed or depleted before arrival, monitors observed **50 cancelled actions** and **228 failed consumption/pickup attempts**, forcing agents to explore farther afield.
- **Communication & Proto-Language**: Agents sent **1649 vocal signals** across raw instinctive cries and emerging shared proto-word combinations. Across living agents at 30:00, individuals accumulated Kai (`kai`): 27 learned concept-word associations, Nala (`nala-3`): 23 learned concept-word associations, Koda (`koda-4`): 18 learned concept-word associations, Zuri (`zuri-5`): 17 learned concept-word associations, Taru (`taru-6`): 14 learned concept-word associations, Nala (`nala-7`): 15 learned concept-word associations, Koda (`koda-8`): 15 learned concept-word associations, Zuri (`zuri-9`): 1 learned concept-word association.
- **Behavioral Divergence**: Even starting from the same cave clearing with zero pre-seeded knowledge, agents developed distinct personal experiential histories driven by their personality weights (e.g., curiosity, caution, labor, sociality, experimentation) and local discoveries.
- **Conflict & Hazards**: Monitors observed **142 conflict/danger events**, including **119 wildlife maulings**, **23 toxic plant poisonings**, and **0 predator deterrences**.

---

## F. Monitoring System Performance

| Metric | Result |
|---|---|
| Total Agents Monitored | 14 |
| Total Monitoring Sub-Agents Created | 14 |
| One-to-One Mapping Integrity | PASS (Strict 1:1 bijection verified) |
| Monitoring Coverage | 100% of initial and newborn agents covered |
| Total Persisted Monitor Records | 14427 |
| Cross-Agent Isolation Violations Rejected | 0 (0 unisolated leaks) |
| Missing Records / Crashes | None detected in persisted JSONL streams |

### Per-Agent 1-to-1 Monitor Mapping Table

| Agent ID | Agent Name | Monitor Sub-Agent ID | Final Monitor Status | Observation Records | Vital Samples | Isolation Rejections |
|---|---|---|---|---:|---:|---:|
| `kai` | Kai | `mon-kai` | finalized_end | 2010 | 181 | 0 |
| `ara` | Ara | `mon-ara` | preserved_deceased | 1013 | 81 | 0 |
| `taru` | Taru | `mon-taru` | preserved_deceased | 1159 | 118 | 0 |
| `nala` | Nala | `mon-nala` | preserved_deceased | 1304 | 118 | 0 |
| `koda` | Koda | `mon-koda` | preserved_deceased | 1249 | 118 | 0 |
| `zuri` | Zuri | `mon-zuri` | preserved_deceased | 1165 | 118 | 0 |
| `taru-2` | Taru | `mon-taru-2` | preserved_deceased | 1453 | 26 | 0 |
| `nala-3` | Nala | `mon-nala-3` | finalized_end | 1198 | 107 | 0 |
| `koda-4` | Koda | `mon-koda-4` | finalized_end | 884 | 94 | 0 |
| `zuri-5` | Zuri | `mon-zuri-5` | finalized_end | 904 | 93 | 0 |
| `taru-6` | Taru | `mon-taru-6` | finalized_end | 732 | 81 | 0 |
| `nala-7` | Nala | `mon-nala-7` | finalized_end | 768 | 80 | 0 |
| `koda-8` | Koda | `mon-koda-8` | finalized_end | 491 | 55 | 0 |
| `zuri-9` | Zuri | `mon-zuri-9` | finalized_end | 97 | 12 | 0 |

---

## G. Significant Events

Chronological sample of key directly observed milestones, discoveries, interactions, conflicts, births, and deaths across the 30-minute run:

- **[Sim 00:00 · Day 1 06:00 | Real 2026-12-02T08:32:52.040Z]** (`kai` / `mon-kai`, outcome: `initialized_monitored`): Kai (kai, Gen 1) initialized at 06:00 with dedicated monitor mon-kai.
- **[Sim 00:00 · Day 1 06:00 | Real 2026-12-02T08:32:52.040Z]** (`ara` / `mon-ara`, outcome: `initialized_monitored`): Ara (ara, Gen 1) initialized at 06:00 with dedicated monitor mon-ara.
- **[Sim 00:04 · Day 1 06:03 | Real 2026-12-02T08:32:55.731Z]** (`kai` / `mon-kai`, outcome: `discovery_recorded`): Kai recorded a personal discovery (total 1).
- **[Sim 00:04 · Day 1 06:04 | Real 2026-12-02T08:32:56.165Z]** (`ara` / `mon-ara`, outcome: `discovery_recorded`): Ara recorded a personal discovery (total 2).
- **[Sim 00:17 · Day 1 06:16 | Real 2026-12-02T08:33:08.873Z]** (`ara` / `mon-ara`, outcome: `reproduction`): Kai and Ara bonded — new life is expected soon.
- **[Sim 00:17 · Day 1 06:16 | Real 2026-12-02T08:33:08.885Z]** (`ara` / `mon-ara`, outcome: `gestating`): Ara entered gestation.
- **[Sim 00:53 · Day 1 06:52 | Real 2026-12-02T08:33:44.841Z]** (`taru` / `mon-taru`, outcome: `born_monitored`): Taru (taru, Gen 2) was born and assigned dedicated monitor mon-taru.
- **[Sim 00:53 · Day 1 06:52 | Real 2026-12-02T08:33:44.841Z]** (`ara` / `mon-ara`, outcome: `offspring_born`): Ara became parent to newborn Taru (taru).
- **[Sim 00:53 · Day 1 06:52 | Real 2026-12-02T08:33:44.841Z]** (`kai` / `mon-kai`, outcome: `offspring_born`): Kai became parent to newborn Taru (taru).
- **[Sim 01:07 · Day 1 07:06 | Real 2026-12-02T08:33:58.553Z]** (`taru` / `mon-taru`, outcome: `danger`): Taru tasted Mottled Nightshade and grew ill from its toxins!
- **[Sim 01:07 · Day 1 07:06 | Real 2026-12-02T08:33:58.555Z]** (`taru` / `mon-taru`, outcome: `sickened`): Taru tasted Mottled Nightshade and grew ill from its toxins!
- **[Sim 01:07 · Day 1 07:06 | Real 2026-12-02T08:33:58.556Z]** (`taru` / `mon-taru`, outcome: `sickened`): Taru became ill/poisoned.
- **[Sim 01:46 · Day 1 07:45 | Real 2026-12-02T08:34:38.006Z]** (`kai` / `mon-kai`, outcome: `danger`): Kai was mauled by a cave hyena!
- **[Sim 01:58 · Day 1 07:58 | Real 2026-12-02T08:34:50.081Z]** (`taru` / `mon-taru`, outcome: `shelter`): Taru wove branches and foliage into a sheltered resting hollow.
- **[Sim 05:09 · Day 1 11:08 | Real 2026-12-02T08:38:00.874Z]** (`taru` / `mon-taru`, outcome: `discovery_recorded`): Taru recorded a personal discovery (total 12).
- **[Sim 05:09 · Day 1 11:09 | Real 2026-12-02T08:38:01.181Z]** (`taru` / `mon-taru`, outcome: `discovery_recorded`): Taru recorded a personal discovery (total 13).
- **[Sim 07:21 · Day 1 13:20 | Real 2026-12-02T08:40:12.806Z]** (`taru` / `mon-taru`, outcome: `reproduction`): Taru and Ara bonded — new life is expected soon.
- **[Sim 07:21 · Day 1 13:20 | Real 2026-12-02T08:40:12.810Z]** (`ara` / `mon-ara`, outcome: `gestating`): Ara entered gestation.
- **[Sim 07:57 · Day 1 13:56 | Real 2026-12-02T08:40:48.852Z]** (`nala` / `mon-nala`, outcome: `born_monitored`): Nala (nala, Gen 2) was born and assigned dedicated monitor mon-nala.
- **[Sim 07:57 · Day 1 13:56 | Real 2026-12-02T08:40:48.852Z]** (`taru` / `mon-taru`, outcome: `offspring_born`): Taru became parent to newborn Nala (nala).
- **[Sim 07:57 · Day 1 13:56 | Real 2026-12-02T08:40:48.852Z]** (`ara` / `mon-ara`, outcome: `offspring_born`): Ara became parent to newborn Nala (nala).
- **[Sim 09:18 · Day 1 15:17 | Real 2026-12-02T08:42:09.875Z]** (`nala` / `mon-nala`, outcome: `gestating`): Nala entered gestation.
- **[Sim 09:29 · Day 1 15:28 | Real 2026-12-02T08:42:20.905Z]** (`ara` / `mon-ara`, outcome: `gestating`): Ara entered gestation.
- **[Sim 09:54 · Day 1 15:53 | Real 2026-12-02T08:42:45.845Z]** (`koda` / `mon-koda`, outcome: `born_monitored`): Koda (koda, Gen 3) was born and assigned dedicated monitor mon-koda.
- **[Sim 09:54 · Day 1 15:53 | Real 2026-12-02T08:42:45.845Z]** (`nala` / `mon-nala`, outcome: `offspring_born`): Nala became parent to newborn Koda (koda).
- **[Sim 09:54 · Day 1 15:53 | Real 2026-12-02T08:42:45.845Z]** (`kai` / `mon-kai`, outcome: `offspring_born`): Kai became parent to newborn Koda (koda).
- **[Sim 10:01 · Day 1 16:00 | Real 2026-12-02T08:42:52.681Z]** (`nala` / `mon-nala`, outcome: `discovery_recorded`): Nala recorded a personal discovery (total 9).
- **[Sim 10:04 · Day 1 16:04 | Real 2026-12-02T08:42:56.073Z]** (`nala` / `mon-nala`, outcome: `discovery_recorded`): Nala recorded a personal discovery (total 10).
- **[Sim 10:05 · Day 1 16:04 | Real 2026-12-02T08:42:56.898Z]** (`zuri` / `mon-zuri`, outcome: `born_monitored`): Zuri (zuri, Gen 2) was born and assigned dedicated monitor mon-zuri.
- **[Sim 10:05 · Day 1 16:04 | Real 2026-12-02T08:42:56.898Z]** (`taru` / `mon-taru`, outcome: `offspring_born`): Taru became parent to newborn Zuri (zuri).
- **[Sim 10:05 · Day 1 16:04 | Real 2026-12-02T08:42:56.898Z]** (`ara` / `mon-ara`, outcome: `offspring_born`): Ara became parent to newborn Zuri (zuri).
- **[Sim 11:38 · Day 1 17:37 | Real 2026-12-02T08:44:29.441Z]** (`taru` / `mon-taru`, outcome: `reproduction`): Taru and Ara bonded — new life is expected soon.
- **[Sim 11:38 · Day 1 17:37 | Real 2026-12-02T08:44:29.448Z]** (`ara` / `mon-ara`, outcome: `gestating`): Ara entered gestation.
- **[Sim 11:50 · Day 1 17:49 | Real 2026-12-02T08:44:41.682Z]** (`nala` / `mon-nala`, outcome: `gestating`): Nala entered gestation.
- **[Sim 12:14 · Day 1 18:13 | Real 2026-12-02T08:45:05.416Z]** (`taru-2` / `mon-taru-2`, outcome: `born_monitored`): Taru (taru-2, Gen 2) was born and assigned dedicated monitor mon-taru-2.
- **[Sim 12:14 · Day 1 18:13 | Real 2026-12-02T08:45:05.416Z]** (`taru` / `mon-taru`, outcome: `offspring_born`): Taru became parent to newborn Taru (taru-2).
- **[Sim 12:14 · Day 1 18:13 | Real 2026-12-02T08:45:05.416Z]** (`ara` / `mon-ara`, outcome: `offspring_born`): Ara became parent to newborn Taru (taru-2).
- **[Sim 12:26 · Day 1 18:25 | Real 2026-12-02T08:45:17.680Z]** (`nala-3` / `mon-nala-3`, outcome: `born_monitored`): Nala (nala-3, Gen 3) was born and assigned dedicated monitor mon-nala-3.
- **[Sim 12:26 · Day 1 18:25 | Real 2026-12-02T08:45:17.680Z]** (`koda` / `mon-koda`, outcome: `offspring_born`): Koda became parent to newborn Nala (nala-3).
- **[Sim 12:26 · Day 1 18:25 | Real 2026-12-02T08:45:17.680Z]** (`nala` / `mon-nala`, outcome: `offspring_born`): Nala became parent to newborn Nala (nala-3).
- **[Sim 12:54 · Day 1 18:53 | Real 2026-12-02T08:45:45.635Z]** (`taru` / `mon-taru`, outcome: `danger`): Taru was mauled by a cave hyena!
- **[Sim 12:54 · Day 1 18:54 | Real 2026-12-02T08:45:46.005Z]** (`nala` / `mon-nala`, outcome: `peer_shared`): Nala participated in cooperative give_item initiated by Kai.
- **[Sim 12:54 · Day 1 18:54 | Real 2026-12-02T08:45:46.005Z]** (`kai` / `mon-kai`, outcome: `shared`): Kai offered branch to Nala.
- **[Sim 12:55 · Day 1 18:55 | Real 2026-12-02T08:45:47.164Z]** (`ara` / `mon-ara`, outcome: `danger`): Ara was mauled by a cave hyena!
- **[Sim 13:09 · Day 1 19:09 | Real 2026-12-02T08:46:01.305Z]** (`taru-2` / `mon-taru-2`, outcome: `sickened`): Taru tasted Spotted Red Toadstool and grew ill from its toxins!
- **[Sim 13:09 · Day 1 19:09 | Real 2026-12-02T08:46:01.307Z]** (`taru-2` / `mon-taru-2`, outcome: `sickened`): Taru became ill/poisoned.
- **[Sim 13:14 · Day 1 19:14 | Real 2026-12-02T08:46:05.941Z]** (`ara` / `mon-ara`, outcome: `deceased:predator wounds`): Ara (ara) died due to predator wounds. Complete record preserved by mon-ara.
- **[Sim 13:58 · Day 1 19:58 | Real 2026-12-02T08:46:50.000Z]** (`nala` / `mon-nala`, outcome: `gestating`): Nala entered gestation.
- **[Sim 14:04 · Day 1 20:04 | Real 2026-12-02T08:46:56.151Z]** (`zuri` / `mon-zuri`, outcome: `gestating`): Zuri entered gestation.
- **[Sim 14:34 · Day 1 20:34 | Real 2026-12-02T08:47:26.025Z]** (`koda-4` / `mon-koda-4`, outcome: `born_monitored`): Koda (koda-4, Gen 3) was born and assigned dedicated monitor mon-koda-4.
- **[Sim 14:34 · Day 1 20:34 | Real 2026-12-02T08:47:26.025Z]** (`nala` / `mon-nala`, outcome: `offspring_born`): Nala became parent to newborn Koda (koda-4).
- **[Sim 14:34 · Day 1 20:34 | Real 2026-12-02T08:47:26.025Z]** (`taru` / `mon-taru`, outcome: `offspring_born`): Taru became parent to newborn Koda (koda-4).
- **[Sim 14:40 · Day 1 20:40 | Real 2026-12-02T08:47:32.190Z]** (`zuri-5` / `mon-zuri-5`, outcome: `born_monitored`): Zuri (zuri-5, Gen 3) was born and assigned dedicated monitor mon-zuri-5.
- **[Sim 14:40 · Day 1 20:40 | Real 2026-12-02T08:47:32.190Z]** (`koda` / `mon-koda`, outcome: `offspring_born`): Koda became parent to newborn Zuri (zuri-5).
- **[Sim 14:40 · Day 1 20:40 | Real 2026-12-02T08:47:32.190Z]** (`zuri` / `mon-zuri`, outcome: `offspring_born`): Zuri became parent to newborn Zuri (zuri-5).
- **[Sim 15:03 · Day 1 21:02 | Real 2026-12-02T08:47:54.557Z]** (`taru-2` / `mon-taru-2`, outcome: `danger`): Taru was mauled by a cave hyena!
- **[Sim 15:04 · Day 1 21:03 | Real 2026-12-02T08:47:55.647Z]** (`koda` / `mon-koda`, outcome: `discovery_recorded`): Koda recorded a personal discovery (total 19).
- **[Sim 15:07 · Day 1 21:07 | Real 2026-12-02T08:47:59.015Z]** (`taru-2` / `mon-taru-2`, outcome: `danger`): Taru was mauled by a cave hyena!
- **[Sim 15:09 · Day 1 21:08 | Real 2026-12-02T08:48:00.687Z]** (`nala-3` / `mon-nala-3`, outcome: `discovery_recorded`): Nala recorded a personal discovery (total 12).
- **[Sim 15:23 · Day 1 21:23 | Real 2026-12-02T08:48:15.176Z]** (`taru` / `mon-taru`, outcome: `hunted`): Taru cornered and caught a wild boar!
- **[Sim 15:40 · Day 1 21:40 | Real 2026-12-02T08:48:32.004Z]** (`koda-4` / `mon-koda-4`, outcome: `sickened`): Koda tasted Spotted Red Toadstool and grew ill from its toxins!
- **[Sim 15:40 · Day 1 21:40 | Real 2026-12-02T08:48:32.006Z]** (`koda-4` / `mon-koda-4`, outcome: `sickened`): Koda became ill/poisoned.
- **[Sim 15:42 · Day 1 21:41 | Real 2026-12-02T08:48:33.451Z]** (`nala` / `mon-nala`, outcome: `peer_shared`): Nala participated in cooperative give_item initiated by Taru.
- **[Sim 15:42 · Day 1 21:41 | Real 2026-12-02T08:48:33.451Z]** (`taru` / `mon-taru`, outcome: `shared`): Taru offered meat to Nala.
- **[Sim 16:10 · Day 1 22:10 | Real 2026-12-02T08:49:02.271Z]** (`nala` / `mon-nala`, outcome: `reproduction`): Taru and Nala bonded — new life is expected soon.
- **[Sim 16:10 · Day 1 22:10 | Real 2026-12-02T08:49:02.279Z]** (`nala` / `mon-nala`, outcome: `gestating`): Nala entered gestation.
- **[Sim 16:14 · Day 1 22:14 | Real 2026-12-02T08:49:05.972Z]** (`nala-3` / `mon-nala-3`, outcome: `gestating`): Nala entered gestation.
- **[Sim 16:15 · Day 1 22:14 | Real 2026-12-02T08:49:06.796Z]** (`taru-2` / `mon-taru-2`, outcome: `deceased:predator wounds`): Taru (taru-2) died due to predator wounds. Complete record preserved by mon-taru-2.
- **[Sim 16:31 · Day 1 22:30 | Real 2026-12-02T08:49:22.656Z]** (`zuri-5` / `mon-zuri-5`, outcome: `gestating`): Zuri entered gestation.
- **[Sim 16:46 · Day 1 22:46 | Real 2026-12-02T08:49:38.271Z]** (`taru-6` / `mon-taru-6`, outcome: `born_monitored`): Taru (taru-6, Gen 3) was born and assigned dedicated monitor mon-taru-6.
- **[Sim 16:46 · Day 1 22:46 | Real 2026-12-02T08:49:38.271Z]** (`nala` / `mon-nala`, outcome: `offspring_born`): Nala became parent to newborn Taru (taru-6).
- **[Sim 16:46 · Day 1 22:46 | Real 2026-12-02T08:49:38.271Z]** (`taru` / `mon-taru`, outcome: `offspring_born`): Taru became parent to newborn Taru (taru-6).
- **[Sim 16:50 · Day 1 22:50 | Real 2026-12-02T08:49:41.975Z]** (`nala-7` / `mon-nala-7`, outcome: `born_monitored`): Nala (nala-7, Gen 4) was born and assigned dedicated monitor mon-nala-7.
- **[Sim 16:50 · Day 1 22:50 | Real 2026-12-02T08:49:41.975Z]** (`nala-3` / `mon-nala-3`, outcome: `offspring_born`): Nala became parent to newborn Nala (nala-7).
- **[Sim 16:50 · Day 1 22:50 | Real 2026-12-02T08:49:41.975Z]** (`koda` / `mon-koda`, outcome: `offspring_born`): Koda became parent to newborn Nala (nala-7).
- **[Sim 17:45 · Day 1 23:44 | Real 2026-12-02T08:50:36.511Z]** (`taru-6` / `mon-taru-6`, outcome: `shelter`): Taru wove branches and foliage into a sheltered resting hollow.
- **[Sim 19:06 · Day 2 01:06 | Real 2026-12-02T08:51:58.096Z]** (`nala` / `mon-nala`, outcome: `shelter`): Nala wove branches and foliage into a sheltered resting hollow.
- **[Sim 20:01 · Day 2 02:01 | Real 2026-12-02T08:52:52.942Z]** (`taru` / `mon-taru`, outcome: `discovery_recorded`): Taru recorded a personal discovery (total 41).
- **[Sim 20:01 · Day 2 02:01 | Real 2026-12-02T08:52:52.942Z]** (`kai` / `mon-kai`, outcome: `discovery_recorded`): Kai recorded a personal discovery (total 43).
- **[Sim 20:23 · Day 2 02:22 | Real 2026-12-02T08:53:14.603Z]** (`taru` / `mon-taru`, outcome: `deceased:old age`): Taru (taru) died due to old age. Complete record preserved by mon-taru.
- **[Sim 20:29 · Day 2 02:29 | Real 2026-12-02T08:53:21.084Z]** (`zuri` / `mon-zuri`, outcome: `reproduction`): Koda and Zuri bonded — new life is expected soon.
- **[Sim 20:29 · Day 2 02:29 | Real 2026-12-02T08:53:21.092Z]** (`zuri` / `mon-zuri`, outcome: `gestating`): Zuri entered gestation.
- **[Sim 20:37 · Day 2 02:36 | Real 2026-12-02T08:53:28.333Z]** (`nala-7` / `mon-nala-7`, outcome: `gestating`): Nala entered gestation.
- **[Sim 20:41 · Day 2 02:41 | Real 2026-12-02T08:53:33.139Z]** (`zuri-5` / `mon-zuri-5`, outcome: `gestating`): Zuri entered gestation.
- **[Sim 21:05 · Day 2 03:05 | Real 2026-12-02T08:53:57.043Z]** (`koda-8` / `mon-koda-8`, outcome: `born_monitored`): Koda (koda-8, Gen 3) was born and assigned dedicated monitor mon-koda-8.
- **[Sim 21:05 · Day 2 03:05 | Real 2026-12-02T08:53:57.043Z]** (`zuri` / `mon-zuri`, outcome: `offspring_born`): Zuri became parent to newborn Koda (koda-8).
- **[Sim 21:05 · Day 2 03:05 | Real 2026-12-02T08:53:57.043Z]** (`koda` / `mon-koda`, outcome: `offspring_born`): Koda became parent to newborn Koda (koda-8).
- **[Sim 22:00 · Day 2 04:00 | Real 2026-12-02T08:54:51.875Z]** (`nala` / `mon-nala`, outcome: `danger`): Nala tasted Mottled Nightshade and grew ill from its toxins!
- **[Sim 22:00 · Day 2 04:00 | Real 2026-12-02T08:54:51.877Z]** (`nala` / `mon-nala`, outcome: `sickened`): Nala tasted Mottled Nightshade and grew ill from its toxins!
- **[Sim 22:00 · Day 2 04:00 | Real 2026-12-02T08:54:51.882Z]** (`nala` / `mon-nala`, outcome: `sickened`): Nala became ill/poisoned.
- **[Sim 22:49 · Day 2 04:48 | Real 2026-12-02T08:55:40.823Z]** (`koda-8` / `mon-koda-8`, outcome: `danger`): Koda tasted Mottled Nightshade and grew ill from its toxins!
- **[Sim 23:55 · Day 2 05:55 | Real 2026-12-02T08:56:46.880Z]** (`nala-3` / `mon-nala-3`, outcome: `shared`): Nala offered branch to Kai.
- **[Sim 23:55 · Day 2 05:55 | Real 2026-12-02T08:56:46.880Z]** (`kai` / `mon-kai`, outcome: `peer_shared`): Kai participated in cooperative give_item initiated by Nala.
- **[Sim 24:20 · Day 2 06:20 | Real 2026-12-02T08:57:11.796Z]** (`koda-8` / `mon-koda-8`, outcome: `hunted`): Koda cornered and caught a wild boar!
- **[Sim 25:08 · Day 2 07:08 | Real 2026-12-02T08:58:00.137Z]** (`koda-8` / `mon-koda-8`, outcome: `discovery_recorded`): Koda recorded a personal discovery (total 16).
- **[Sim 25:13 · Day 2 07:12 | Real 2026-12-02T08:58:04.428Z]** (`nala-3` / `mon-nala-3`, outcome: `discovery_recorded`): Nala recorded a personal discovery (total 39).
- **[Sim 25:15 · Day 2 07:14 | Real 2026-12-02T08:58:06.743Z]** (`koda-8` / `mon-koda-8`, outcome: `danger`): Koda tasted Spotted Red Toadstool and grew ill from its toxins!
- **[Sim 25:15 · Day 2 07:14 | Real 2026-12-02T08:58:06.746Z]** (`koda-8` / `mon-koda-8`, outcome: `sickened`): Koda tasted Spotted Red Toadstool and grew ill from its toxins!
- **[Sim 25:15 · Day 2 07:14 | Real 2026-12-02T08:58:06.748Z]** (`koda-8` / `mon-koda-8`, outcome: `sickened`): Koda became ill/poisoned.
- **[Sim 27:27 · Day 2 09:26 | Real 2026-12-02T09:00:18.645Z]** (`nala` / `mon-nala`, outcome: `deceased:old age`): Nala (nala) died due to old age. Complete record preserved by mon-nala.
- **[Sim 27:29 · Day 2 09:28 | Real 2026-12-02T09:00:20.356Z]** (`taru-6` / `mon-taru-6`, outcome: `hunted`): Taru cornered and caught a wild boar!
- **[Sim 27:35 · Day 2 09:34 | Real 2026-12-02T09:00:26.615Z]** (`zuri` / `mon-zuri`, outcome: `reproduction`): Koda and Zuri bonded — new life is expected soon.
- **[Sim 27:35 · Day 2 09:34 | Real 2026-12-02T09:00:26.622Z]** (`zuri` / `mon-zuri`, outcome: `gestating`): Zuri entered gestation.
- **[Sim 27:41 · Day 2 09:41 | Real 2026-12-02T09:00:33.175Z]** (`zuri-5` / `mon-zuri-5`, outcome: `gestating`): Zuri entered gestation.
- **[Sim 27:45 · Day 2 09:44 | Real 2026-12-02T09:00:36.394Z]** (`nala-7` / `mon-nala-7`, outcome: `gestating`): Nala entered gestation.
- **[Sim 28:11 · Day 2 10:10 | Real 2026-12-02T09:01:02.573Z]** (`zuri-9` / `mon-zuri-9`, outcome: `born_monitored`): Zuri (zuri-9, Gen 3) was born and assigned dedicated monitor mon-zuri-9.
- **[Sim 28:11 · Day 2 10:10 | Real 2026-12-02T09:01:02.573Z]** (`zuri` / `mon-zuri`, outcome: `offspring_born`): Zuri became parent to newborn Zuri (zuri-9).
- **[Sim 28:11 · Day 2 10:10 | Real 2026-12-02T09:01:02.573Z]** (`koda` / `mon-koda`, outcome: `offspring_born`): Koda became parent to newborn Zuri (zuri-9).
- **[Sim 28:51 · Day 2 10:50 | Real 2026-12-02T09:01:42.485Z]** (`koda-8` / `mon-koda-8`, outcome: `hunted`): Koda cornered and caught a forest gazelle!
- **[Sim 28:52 · Day 2 10:52 | Real 2026-12-02T09:01:44.207Z]** (`koda-4` / `mon-koda-4`, outcome: `shared`): Koda offered branch to Zuri.
- **[Sim 28:52 · Day 2 10:52 | Real 2026-12-02T09:01:44.207Z]** (`zuri-5` / `mon-zuri-5`, outcome: `peer_shared`): Zuri participated in cooperative give_item initiated by Koda.
- **[Sim 28:55 · Day 2 10:54 | Real 2026-12-02T09:01:46.617Z]** (`kai` / `mon-kai`, outcome: `shelter`): Kai wove branches and foliage into a sheltered resting hollow.
- **[Sim 29:08 · Day 2 11:07 | Real 2026-12-02T09:01:59.320Z]** (`zuri-9` / `mon-zuri-9`, outcome: `shelter`): Zuri wove branches and foliage into a sheltered resting hollow.
- **[Sim 29:24 · Day 2 11:23 | Real 2026-12-02T09:02:15.364Z]** (`koda` / `mon-koda`, outcome: `fire`): Koda struck sparks into dry tinder and ignited a flickering fire!
- **[Sim 29:24 · Day 2 11:23 | Real 2026-12-02T09:02:15.615Z]** (`koda` / `mon-koda`, outcome: `deceased:old age`): Koda (koda) died due to old age. Complete record preserved by mon-koda.
- **[Sim 29:31 · Day 2 11:31 | Real 2026-12-02T09:02:23.109Z]** (`zuri` / `mon-zuri`, outcome: `deceased:old age`): Zuri (zuri) died due to old age. Complete record preserved by mon-zuri.
- **[Sim 29:46 · Day 2 11:45 | Real 2026-12-02T09:02:37.674Z]** (`nala-3` / `mon-nala-3`, outcome: `gestating`): Nala entered gestation.
- **[Sim 29:52 · Day 2 11:51 | Real 2026-12-02T09:02:43.306Z]** (`zuri-5` / `mon-zuri-5`, outcome: `gestating`): Zuri entered gestation.

---

## H. Scientific Findings

### Directly Observed Results
1. **Autonomous Survival Without Pre-Seeded Knowledge**: Starting from complete ignorance (0 beliefs, 0 spatial memories, 0 tools, 0 words), agents explored the valley, tested objects by trial and error, avoided toxic species after negative health deltas, and maintained survival drives across day-night and weather cycles over 30 real minutes.
2. **Event-Driven 1-to-1 Monitoring Integrity**: Every initial and newborn agent maintained a strict 1-to-1 binding with its isolated observer sub-agent, capturing before-and-after physiological states and preserving full dossiers even when agents died or memory buffers rotated.
3. **Real Backend Persistence**: 14427 individual monitor observations and 2915 unified civilization events were continuously persisted to disk in JSONL format without disrupting the 20 Hz simulation timestep.

### Unexpected / Notable Patterns
- Agents experienced 23 poisoning incident(s) from untested toxic flora before learning aversive avoidance beliefs.
- Organic pair-bonding produced 12 newborn(s), demonstrating that mutual trust and survival equilibrium emerged naturally within 30 minutes at 1x speed.

### Interpretations & What Remains Unproven
- *Interpretation (Hypothesis)*: Differences in tool crafting, fire ignition, and survival outcomes across individuals likely reflect a combination of personality weights and early spatial proximity to flint/branches, though a single seed (`4021`) cannot separate personality effects from spatial luck.
- *Unproven*: Multi-seed statistical significance across different environmental seeds and active multi-provider external LLM inference (when API keys are supplied) were not measured in this single-run experiment.

---

## I. Conclusion

This 30-minute real-time experiment demonstrates that EON's integrated backend can autonomously initialize an ignorant digital population at Civilization Time 00:00, execute continuous physics, ecology, social learning, and lifecycle mechanics for a full 30 minutes of real execution time, persist every meaningful state transition to durable storage, and operate a strictly isolated 1-to-1 sub-agent monitoring architecture across both founding and dynamically born agents without interfering with agent autonomy.

---

## J. Limitations

1. **External LLM Inference**: No external LLM provider API keys were present in the execution environment, so all cognition ran on the local deterministic EmergentAgentBrain fallback inside HybridAgentBrain rather than live remote LLM endpoints. This experiment therefore cannot measure remote LLM reasoning quality or token latency.
2. **Single Seed & Single Run**: Results come from one continuous 30-minute run (seed `4021`), so statistical variance across seeds is not measured here.
3. **Population Cap & Timescale**: The simulation engine caps living population at 10 agents and runs 30 in-world hours across 30 real minutes at `1x` speed, limiting observation of multi-generational cultural drift beyond 2–3 generations.
4. **Metrics Not Supported Numerically**: Scalar "intelligence score" is not defined as a single number in the simulation model and is explicitly reported as **Not measured** rather than estimated.
5. **Kerovin Direct API Publishing**: No Kerovin API integration, endpoint, or credentials exist in the workspace; accordingly, this report is generated in persistent, publication-ready Markdown, HTML, and JSON formats ready for direct upload or presentation on Kerovin.

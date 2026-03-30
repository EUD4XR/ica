# RuleBotMultiAgent

A multi-agent version of RuleBot, developed with [LangGraph](https://langchain-ai.github.io/langgraph/), that adopts an automation creation process inspired by the stages defined by Nielsen and Norman, as described in [*Tell-XR: Conversational End-User Development of XR Automations*](https://dl.acm.org/doi/10.1007/978-3-032-04999-5_35).

Starting from the work by Nielsen and Norman [Nielsen and Norman, 2024], we analysed user-created automations and identified four main stages leading to their creation.

## Automation Creation Stages

### 1. Define
In this phase, the user defines a high-level automation goal by describing the objective they want to achieve through one or more automations.

At this stage, the user may simply refer to a desired effect, for example:
- “I’d like to have a more comfortable environment when I get back home after work”
- “I’d like to feel more secure when I get back home and it’s dark”

The output of the Define phase is therefore a broad intention or goal that the user wants to achieve through one or more automation rules.

### 2. Explore
In this phase, the user starts identifying the rule that can satisfy the goal defined in the previous phase.

To do so, the user interacts with the conversational agent to discover which sensors, actuators, devices, and services are available in the environment and can therefore be used to realise the intended automation.

Continuing the previous example, after interacting with the assistant, the user may discover that:
- a motion sensor is available at the house entrance
- a light is available at the entrance

As a result, the initial high-level intention “I’d like to feel more secure when I get back home and it’s dark” can be made more concrete through an initial rule such as:

“When there is motion at the house entrance, switch on the entrance light.”

The intelligent assistant may also proactively suggest sensors or actuators typically associated with the current goal. For example, in the case of “feeling more secure”, it may suggest entrance motion sensors, smart locks, window locks, or alarms.

When the user already expresses their request in terms of specific devices and actions, the Define phase can be skipped and the interaction can start directly from Explore.

### 3. Refine
In this phase, the user refines the rule identified in the previous step until it becomes fully specified.

For example, if the entrance includes different lights or configurable light properties, the user may need to specify:
- which light to use
- which colour to set
- how long the light should remain on
- any additional constraints

The initial rule:

“When there is motion at the house entrance, switch on the entrance light.”

can therefore be refined into:

“When there is motion at the house entrance, turn on the entrance light in white for 1 minute.”

The need for refinement depends on the characteristics of the involved devices and services. For instance, if the light only supports a single colour, there is no need to refine that aspect.

### 4. Confirm and Export
In the final phase, the user confirms the resulting automation and then saves it.

## Task Modelling Support

The chatbot also supports task modelling, allowing users to combine multiple rules through higher-level operators such as:
- sequence
- choice
- order independence

## Prompts

The `./src/prompts` folder contains the prompts used in the various parts of the system:
- the multi-agents composing the solution
- the routing logic, which decides which agent should respond based on the current node and the incoming user message
- extraction of an abstract plan from the user, involving the definition of a task composed of multiple rules
- creation or modification of one or more automations
- creation or modification of one or more tasks

## Output Structures

The `./src/output-structures` folder contains the structures used to define the expected LLM outputs for the different cases.

## Tools

The `./src/tools` folder contains all the tools used by the chatbot to communicate with the rule engine, such as:
- retrieving contextual information
- storing confirmed rules
- storing confirmed tasks

## Required Environment Variables

- **LLM**: OpenAI API key or Azure API key, depending on the selected configuration
- **Home Assistant**: server URL and bearer token
- **SEQ**: server URL and API key
- **Device**: application URL

## Install Dependencies

```bash
npm install
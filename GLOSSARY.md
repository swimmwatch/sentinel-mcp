# Sentinel MCP

Runs watchers on behalf of the owner and tells the owner's assistant what they observed.

## Language

**Dot**:
The owner's personal ChatGPT assistant. It subscribes to **Events** and decides how to respond.

**Watcher**:
A standing request to observe one **Source** and to publish an **Event** when its **Check** is met. The same version with the same observations, memory and time always produces the same **Events**.
_Avoid_: Monitor, job, automation

**Source**:
Where a **Watcher** looks: a public address, a private system through a **Connector**, or incoming **Signals**.

**Connector**:
The data that a **Scenario** needs for one system: freely declared fields with type, description and value, some of them secret. It limits nothing.
_Avoid_: Integration, credential, account

**Scenario**:
A **Check** with inputs that an agent wrote once and that many **Watchers** use. It refers to the fields of **Connectors** by name.
_Avoid_: Template, playbook

**Check**:
What decides whether an observation is worth an **Event**. It is either a **Rule** or a **Script**.

**Rule**:
A **Check** made of one selection and one comparison, without code.

**Script**:
A **Check** made of commands or code, for what no **Rule** can express. It gets the real values of the **Connectors** it names.

**Run**:
One observation of a **Source** with its **Check**. It is met, not met, failed or deferred. A failed **Run** never means "not met".

**Signal**:
A signed call from another system that a **Watcher** treats as an observation.
_Avoid_: Event, webhook

**Event**:
A fact about a **Watcher** that the server recorded: its **Check** was met, or it ended by itself. Its identity stays the same however often it is delivered.
_Avoid_: Notification, alert, message

**Notification**:
What **Dot** tells the owner about an **Event**. Delivering an **Event** does not prove that a **Notification** was shown.

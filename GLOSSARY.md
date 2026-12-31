# Sentinel MCP

Runs watchers on behalf of the owner and tells the owner's assistant what they observed.

## Language

**Dot**:
The owner's personal ChatGPT assistant. It subscribes to **Events** and decides how to respond.

**Watcher**:
A deterministic script that turns explicit observations into **Events**. The same observations always produce the same **Events**.

**Event**:
An occurrence that a **Watcher** observed, with an identity that stays the same however often it is delivered.
_Avoid_: Notification, alert, message

**Notification**:
What **Dot** tells the owner about an **Event**. Delivering an **Event** does not prove that a **Notification** was shown.

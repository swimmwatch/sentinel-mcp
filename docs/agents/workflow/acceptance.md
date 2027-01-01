<!-- setup-project-workflow 1.3.0 · shared: an update replaces this file; rules of this project belong in WORKFLOW.md -->
# Milestones and acceptance

After every milestone the owner tries the product and decides how it goes on. An acceptance is a Task of its own: blocked by every Task of its milestone, it blocks the first Tasks of the next.

## Steps

1. **Claim** it as soon as it is ready, together with the refactoring of the milestone if the project has that part, and with nothing else.
2. **Prepare.** Start the product from the main branch in an environment of its own and go through the whole script. A step that fails is corrected before the invitation.
3. **Invite** with the [text](#invitation), one message, and move the card to the state for the acceptance.
4. **Wait.** Answer questions, keep the environment on this build, write the remarks down in the owner's words under `## Remarks`. No other Task, correction or plan is worked on. One reminder after `reminder_hours`. Silence is no acceptance.
5. **Sort.** When he says that this is all, answer with one list: each remark, the decision (added to a later Task, new Task, no change with the reason) and where it goes. Add the later Tasks that his remarks make wrong or superfluous. He confirms before anything starts. Only a defect that keeps him from trying the rest is corrected at once.
6. **Change the plan** in one change request: sources first, then every later Task that contradicts them. Corrections stand first in the next milestone; what builds on the same place waits for them.
7. **Close** when he confirmed the list or wrote that he accepts, and the plan and the refactoring are merged. The next acceptance begins with the corrections.

## Invitation

In the owner's language, at most one screen, no internal terms, at most ten steps or about 20 minutes.

```text
Приёмка <N>: <название этапа>

Что теперь работает
<3–6 строк: что вы можете делать>

Куда зайти
<адрес или команда и что откроется>

Что проверить
1. <действие> → <что должно получиться>

Чего пока нет, и это не ошибка
<что и на каком этапе появится>

Решения, которые я принял без вас
<решение и причина, по строке>

На что нужен ваш взгляд
<2–4 вопроса>

Что понадобится от вас к следующему этапу
<или «ничего»>

Пишите замечания в любом виде. Когда закончите, напишите «это всё».
Замечания станут задачами следующего этапа: я пришлю список, вы его подтвердите.
Если всё подходит, напишите «принято», и я начну этап <N+1>.
```

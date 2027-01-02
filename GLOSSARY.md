# Gradear

Gradear helps a university student choose next term's schedule: it builds every feasible schedule from the courses still pending, scores each one by the student's own criteria and lets them compare and pick.

## Academic structure

**Course**:
A subject of a **Curriculum**, identified by its code (Portuguese UI: *disciplina*).
_Avoid_: subject, matéria

**Section**:
One offering of a **Course** in a **Term**, with its **Professors**, **Meeting times**, room and seats (UI: *turma*).
_Avoid_: class, turma

**Meeting time**:
A weekday and time slot when a **Section** meets, as written in the university's code (for example `24T23`).
_Avoid_: horário, slot

**Term**:
An academic semester, such as 2027.1 (UI: *período*).
_Avoid_: semester, período

**Curriculum**:
The **Courses** a degree requires and the prerequisites between them (UI: *fluxograma*).
_Avoid_: flowchart, fluxograma

**Degree**:
A course of study of the university, such as Software Engineering, which has one or more versions of its **Curriculum** (UI: *curso*).

**Curriculum version**:
One version of a **Curriculum**, written as the degree code and the version, such as 6360/2; the one in force comes first, and the student's **Transcript** names the one they follow (UI: *matriz*). One without the number of SIGAA is written by its **Term** and type, such as "2019.2 bacharelado", and is never called the one in force.
_Avoid_: grade, flowchart

**Shift**:
When the classes of a **Degree** are given, by day or by night; it belongs to the degree code, and is told only when a document of the university confirms that code (UI: *turno*, *diurno*, *noturno*).
_Avoid_: period, turno

**Level**:
The place of a **Course** in the **Curriculum** version, as it suggests (UI: *nível*); optional courses have none.
_Avoid_: term, semester

**Transcript**:
The record of the **Courses** a **Student** has taken and passed (UI: *histórico*).
_Avoid_: histórico, record

**Pending course**:
A **Course** of the **Curriculum** not yet passed whose prerequisites the **Transcript** meets. From "Meu curso", the mandatory courses of the chosen **Curriculum version** not yet passed, by **Level**.

**Locked course**:
A mandatory **Course** of the **Curriculum** not yet passed that still misses a prerequisite in every alternative.
_Avoid_: blocked course

**Opens**:
A **Course** opens a **Locked course** when passing it is part of a way to take that one, directly or through others (UI: *abre*).
_Avoid_: unlocks (only the name of the **Criterion**)

**Equivalent course**:
A **Course** whose approval counts as another one, in the direction the university publishes: passing Y fulfils X, which does not mean that passing X fulfils Y (UI: *equivalente*).
_Avoid_: similar course, substitute

**Alternative**:
An **Equivalent course**, or a group of them required together, that the **Student** accepted for a wanted **Course**; a **Schedule** has the course or the alternative, never both.
_Avoid_: option, replacement

**Campus**:
A university site where a **Section** meets; Gama (FCTE) and Darcy Ribeiro are far apart.

**Professor**:
A teacher of a **Section**, identified by the name the university publishes; nicknames resolve to it.

**Student**:
The person planning their **Term** in Gradear.
_Avoid_: user

## Schedules and scores

**Schedule**:
A set of **Sections**, at most one per **Pending course**, that breaks no **Hard constraint** (UI: *grade*).
_Avoid_: timetable, grade, combination

**Hard constraint**:
A rule whose violation makes a **Schedule** impossible: a time clash, a **Campus travel conflict**, credits outside the allowed range, an unmet prerequisite, a **Course** already passed, or a class at a **Blocked hour**.
_Avoid_: filter

**Blocked hour**:
An hour of the week the **Student** marks as impossible (UI: *não posso*). The **Sections** with class at it leave the search, except a pinned one. The mark stays on the device. An hour to avoid (UI: *evitar*) is a **Criterion**.
_Avoid_: unavailable slot, busy hour

**Campus travel conflict**:
Two consecutive **Meeting times** on different **Campuses** without enough time to travel between them.

**Criterion**:
A preference that raises or lowers a **Schedule**'s **Score** without removing it, such as a free lunch hour, a free day or fewer gaps between classes.
_Avoid_: filter, soft constraint

**Weight**:
How much one **Criterion** counts in the **Score**.

**Score**:
A value from 0 to 100 given to a **Schedule**: the weighted sum of its **Criterion** values.

**Score breakdown**:
The share of the **Score** that each **Criterion** contributes.

**Guided path**:
The questions that take a **Student** from every possible **Schedule** to one: what the week cannot miss, what ruins it, and which time is preferred (UI: *caminho guiado*).

**Condition**:
A yes or no about a week, such as a free Saturday, that an answer of the **Guided path** asks for.
_Avoid_: filter

**Funnel**:
How many **Schedules** are left after each answer of the **Guided path**.

**Character sheet**:
The advanced mode in which the **Student** spends points on **Criteria** like the attributes of a role-playing character.

## Reviews

**Review source**:
An origin of evaluations of **Professors** and **Courses**: UnDb, AvaliaUnB, the student evaluation spreadsheet, student groups (numeric counts and **Themes**), or Gradear's anonymous questionnaire.

**Theme**:
A short statement about a **Professor**'s teaching or a **Course**, rewritten from student group messages without identifying who wrote them.
_Avoid_: comment, quote

**Pass rate**:
The share of students who passed a **Course** or a **Professor**'s **Sections**, either official or provisional. The official one of a whole **Course** counts in one **Criterion**, the difficulty balance; the others are shown for information only (UI: *taxa de aprovação*).

**Term percentage**:
The percentage of students who passed or who failed a **Course** in one **Term**, as UnB sent it without the number of students. It is never averaged, turned into a **Pass rate** or used in the **Score**.

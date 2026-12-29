# Feature Specification: The Music of the Week

**Created**: 2026-12-28 · **Decision**: ADR 0060
**Input**: the owner, 2026-12-28: "the sounds do not have the instrumental version yet (...) I will need you to redo it with the right sounds"

## Requirements

- **FR-701**: the same schedule gives the same notes on any device, in any order of the courses.
- **FR-702**: the music lasts 15 seconds: two for each day, Monday to Saturday, and three for the signature.
- **FR-703**: a course has the same five notes in every schedule. A later class starts later in its day. A free day has no melody, and the whole chord off the beat.
- **FR-704**: the area with most hours of class chooses the band. Between equals, the first in alphabetical order; for an unknown unit, Humanities.
- **FR-705**: every scale has five notes and no semitone, so that two melodies at once do not clash. A melody that starts over another one is softer.
- **FR-706**: only the recordings of the schedule are downloaded, only after "Tocar a grade", at most 110 KB.
- **FR-707**: on an iPhone in silent mode the music is heard and the short effects are not (ADR 0040).
- **FR-708**: when a recording cannot be had, or takes more than 20 seconds, the week still goes by on the screen, with a message. When the browser does not let the page play, the week does not go by, and a message asks for another touch.
- **FR-709**: a change in the notes of an existing schedule needs a new rule number.

## The bands

All at the same speed. The key is the root of the chords.

| Area | Units | Melody | Under it | Rhythm | Key |
| --- | --- | --- | --- | --- | --- |
| Exact sciences and computing | CIC EST ICE IFD IQD MAT | glockenspiel | xylophone, without a pause | a clock: sixteen even steps | D major |
| Engineering | ENC ENE ENM EPR FCTE FGA FTD | marimba in octaves | tuba | a machine: bass drum on the beat, brake drum and anvil | A minor |
| Health | CBH DSC ENF FAR FCE FCS FCTS FEF FMD NUT ODT | harp | harp in waves | twelve steps, no drums | F major |
| Life, earth and field | BOT CDS CEL CER CFS ECL EFL FAV FIT FUP GEA GEM ICB ICH IGD ZOO | ocarina | balafon | agogô, conga and shaker | G mixolydian |
| Humanities | DAN ELA FIL HIS ICS SER SOL | low piano | cello, held | slow, twelve steps, no drums | C minor |
| Education and psychology | FED MTC PAD PCL PED PPB PST IPD TEF | recorder, short | kalimba | a playground game: claps and tambourine | C major |
| Law, management and politics | ADM CCA CET ECO FDD GPP IRI POL | pipe organ | organ chords and pedal | a march on the snare | D dorian |
| Letters, communication and information | COM DAP FAC FCI ILD JOR LET LIP TEL | harmonica | strummed strings and double bass | bossa: claves and cabasa | E major |
| Arts and music | CEN IDA MUS VIS | tenor saxophone | walking double bass | jazz, with a late second step | B flat minor |
| Architecture and design | DIN FAU PRO TAU TEC | plucked violins | plucked cellos | ten steps, in five, with triangle and wood block | E flat lydian |

## Out of scope

- The film of the week for a story, the retrospective, and the melody of a single course by itself.

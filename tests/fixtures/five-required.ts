/**
 * Five mandatory courses as UnB offers them in 2027.1. Three of them have a single section, all at
 * the same time, so two have to go before any schedule appears.
 */
const course = (code: string, name: string, times: readonly string[]) => ({
  code,
  name,
  hours: 60,
  sections: times.map((meetingTimes, i) => ({
    id: String(i + 1).padStart(2, "0"),
    professors: [],
    meetingTimes,
    campus: "darcy-ribeiro",
    room: null,
    seats: null,
  })),
});

export const FIVE_REQUIRED = [
  course(
    "PAD0028",
    "ORGANIZACAO DA EDUCACAO BRASILEIRA",
    "4T2345 2N1234 6N1234 5T2345 6N1234 3N1234 6M1234 6N1234 6M1234 5N1234 2T2345 2N1234 3M1234 24M34".split(
      " ",
    ),
  ),
  course("LIP0101", "SINTAXE DO PORTUGUES CONTEMPORANEO 2", ["24T45"]),
  course("LIP0050", "FILOLOGIA ROMANICA 1", ["35M34"]),
  course("LIP0135", "HISTORIA DA LINGUA PORTUGUESA", ["24T45"]),
  course("LIP0133", "SINTAXE DO PORTUGUES CLASSICO", ["24T45"]),
];

export const FIVE_CODES = FIVE_REQUIRED.map(({ code }) => code);

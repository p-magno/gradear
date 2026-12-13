# 0021. Weekly visual-polish issue for the 21st.dev robot

- **Date:** 2026-12-12
- **Status:** Accepted

When the 21st.dev visual robot starts changing Gradear's code, it opens an issue "Visual polish: week of DD/MM" on Monday, and the Friday pull request closes it (`Closes #N`). This holds while the owner is on the free 21st.dev plan; it may be revisited if he subscribes.

**Owner's reason:** every pull request keeps closing an issue, with no exception for the robot, and each week shows up on GitHub as one issue → pull request pair.

## Considered Options
- The weekly pull request only references the screen issues it touched (an exception to the rule).
- The robot leaves commits on a branch and the main session turns the good ones into pull requests (manual work every week).
- The robot keeps making HTML prototypes only and never touches the code.

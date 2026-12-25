> **Routes changed (integration branch).** The classroom prototype this document describes is now served at `/prototype/` (teacher) and `/prototype/?join` (students). `/` is the production application. See docs/INTEGRATION_STATUS.md.

# Running a class

1. Open the app address on your computer (for example `http://localhost:8080`). Use Chrome or Edge and keep this tab open for the whole class.
2. Pick or create an activity as usual, then press **Create session**. The code appears in the lobby, and a blue banner at the bottom-left shows the student address and the code.
3. Students open the address shown in the banner (it ends with `?join`), type the 6-digit code, then their name. They appear in your lobby.
4. Run the class exactly as in the prototype (instructions, start, next, reveal, groups, Control Center sequences). Students' phones follow.
5. Before you close the tab: use the prototype's **Results / Export** buttons. Results are saved in *this browser* (last 30 sessions), not on the server.

If a student's phone loses signal, they reload the page: they return as the same participant. If *you* reload or close the teacher tab, the running session is lost (finished results already saved stay).
The teacher's activity library is saved in the browser you use. Use the library **Export** button to back it up or move it to another computer.

# Research budget protocols

Record the protocol ID, exact copied prompt, task ID, model, reasoning effort and time budget with each evaluation. Keep earlier results under their original protocol.

* **MW-1** gave a time allowance without instructing the agent to continue after finding a feasible construction. The frozen task text in `docs/data.js` preserves that wording.
* **MW-2** asks the agent to keep improving until it establishes global optimality or needs the remaining time for verification and packaging. Matching a reference alone does not establish optimality. There is no minimum runtime or score bonus for elapsed time.

For MW-2, use the website’s Copy to Agent output. The shared formatter `promptFor` in `docs/app.js` applies the selected number of minutes. The home page, batch picker and individual cards use this formatter. A fixed set has independent budgets. Agent’s choice has one shared budget including selection.

The research budget includes final verification and packaging. The separate CPU limit for replaying the submitted program is unchanged. For paired comparisons keep the task snapshot, model, reasoning effort and duration fixed.

# GrantTrail

![Engine](https://img.shields.io/badge/JavaScript-Browser-126459) · [Run from a terminal](#run-from-a-terminal) · [Animated walkthrough](#local-walkthrough)

Review effective access from a local identity snapshot. Trace privileges through inherited roles, identify conflicts and document follow-up decisions without changing a live directory.

![GrantTrail showing five access findings for six synthetic accounts and the two paths giving FIN-042 both payment creation and approval](./preview.png)

**[Download ZIP](https://github.com/bini804/GrantTrail/archive/refs/heads/main.zip)** · [Example snapshot](./sample.json) · [Full screenshot](./preview.png)

Extract the ZIP and run `python -m http.server 8032 --bind 127.0.0.1` in the project folder with Python 3.10+. Visit http://127.0.0.1:8032/ in a modern browser. Stop with Ctrl+C.

## Try it

1. The example has six synthetic accounts and five findings. Inspect FIN-042. The finance role inherits both maker and approver, giving the same account two conflicting permissions.
2. Enter **Split payment approval from creation**, choose Escalate and record the decision. Progress becomes one of five. Select Open to see four remaining findings.
3. Export the review outside the served directory. Reload the page, import the saved JSON and select Reviewed. The rationale and timestamp return. Record a new decision to retain the earlier history.
4. In a copy of the sample change reader's parents to ["finance"]. Import it. The cycle is rejected and the existing campaign stays intact.

## Data flow and policy

Use only synthetic data or minimized local snapshots you are authorized to review. Never include authentication material. The static server delivers the interface and the synthetic example. The browser File API reads your selected file locally. No remote APIs are used. Export includes the input snapshot and rationale history in plaintext. Keep these files private.

The [engine](./engine.js) validates account IDs and walks the role graph with memoization and a recursion stack. It records one representative path per assigned role and permission. The inventory includes accounts with no findings. Four checks cover disabled accounts retaining permissions, privileged active accounts missing MFA, inactive access at or above the configured day limit and conflicting permission pairs. Disabled accounts use only the first check. Critical items sort before high items.

Use [sample.json](./sample.json) as the schema. IDs use letters, numbers, dots, dashes or underscores. Each role has grants and parents. Each account has id, active, mfa, days since use and assigned roles. Policy fields are idleDays, privileged and conflicts. The latest decision per finding controls progress. Import recomputes findings and rejects references to absent findings.

## Verification and limits

Run `node --test test.cjs` with Node.js 20+. Eight tests cover rule evaluation, cycles, unknown roles, review validation and export/import reconstruction.

Up to 500 accounts, 100 roles and 5,000 decision records. Use small trusted snapshots. Broad inheritance can expand memory use. This tool assumes additive permissions without explicit deny rules. Decisions are advisory. The review history is editable JSON without independent proof of approval. Export before refreshing or closing.

## Local walkthrough

![Animated walkthrough of GrantTrail showing access decisions with synthetic data](./tour.gif)

[Open the second screenshot](./example.png)

### Run from a terminal

Use Git and Python 3.10 or newer. Python serves the static files on your computer. The calculations run in your browser. On Windows you can replace `python` with `py`.

```sh
git clone https://github.com/bini804/GrantTrail.git
cd GrantTrail
python -m http.server 8180 --bind 127.0.0.1
```

Visit [localhost on port 8180](http://127.0.0.1:8180/). Stop the server with Ctrl+C. With Node.js 20 or newer, run the tests from the same folder.

```sh
node --test test.cjs
```

### Architecture

```mermaid
flowchart LR
    A["Identity snapshot"] --> B["Inherited role analysis"]
    B --> C["Access decisions"]
```


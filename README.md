# KiranaGraft

**Live demo:** https://kiranagraft-grafthacks.vercel.app

A December 2026 prep prototype for a kirana restock workflow. This is not the January hackathon submission: the problem statements are expected on 15 January 2027, and the product must be adapted then. The browser UI uses deterministic synthetic inventory, mirrors forecasting and expiry estimates in JavaScript, and labels its gateway trace as simulated. Shelf life and supplier on-time reliability are synthetic assumptions. Reorder planning adjusts lead demand for reliability and caps new stock against shelf life; waste-at-risk is estimated from smoothed daily demand. Supplier messages are generated locally for review and copy/paste, and are never sent automatically. No order or message is actually sent.

## Local web demo

Requirements: Node.js compatible with Next.js 16.

```sh
npm install
npm run dev
```

Open http://localhost:3000. Edit on-hand stock and average daily sales, set the weekly budget, then choose **Plan restock**. Export the resulting plan as CSV or JSON. Inventory is browser-session state; refreshing restores the fixed sample dataset.

The sample inventory includes shelf-life days and supplier reliability assumptions. The plan shows expiry waste, margin, risk, and per-supplier message previews in English or Hindi. Copying a preview only places its text on the clipboard; the prototype does not connect to WhatsApp or any supplier. The browser call trace is simulated, and the receiver functions have not been proven through an installed Graftcode gateway.

`expiryDays` is the shelf life assumed for both current and incoming stock, and the cap ignores sales during lead time (a conservative assumption).

## Local Graftcode receiver steps

Install the Graftcode CLI (`gg`) using the current official instructions for your account. The example modules are plain Python and Node classes. Run `scripts/run-gateways.sh` from the project root. The generated install commands and remote URL are account/project specific; copy them from the Graftcode Vision UI into `caller-example/call.mjs` and replace its explicit placeholders. Without those generated values, the caller template is not runnable and the browser trace remains simulated. Gateway installation and calls are still unverified.

## January container plan

After the problem statements are released, adapt the project to the selected statement, validate the receiver contracts against current Graftcode docs, containerize the Python and Node gateways, configure stable remote endpoints through a Project Key if needed, and switch `GraftConfig` to remote mode. Verify live MCP exposure and capture working gateway evidence before submission. No container deployment or stable remote gateway is included in this prep prototype.

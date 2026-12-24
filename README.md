# Machine learning playground

Learn machine learning by walking through a 3D field of real numbers. Every tulip, buoy, pumpkin or bauble is one visitor's height and weight, and the landscape follows the seasons and the time of day.

| Lesson | What it shows |
| --- | --- |
| You | Add your numbers, or try them without saving |
| Line | Linear regression, learned step by step with gradient descent |
| Outliers | Numbers that don't follow the pattern, with a threshold you can move |
| Groups | k-means grouping, round by round |
| Days | Anomaly detection: is today's number normal, going by the days before? |

The lessons learn only from visitors' numbers once there are enough of them. Until then they show an example crowd, which a script made up. The two are never mixed.

## Run it

You need Node.js 22.13 or newer. Python 3 is only needed to change the scenery or the example crowd.

```sh
npm ci
npm run dev                                          # the page with the example crowd
npm run dev:store                                    # the store, in a second terminal
VITE_STORE_URL=http://localhost:8787 npm run dev     # the page with the store
```

The address options are `?season=` with `spring`, `summer`, `autumn`, `winter` or `auto`, `?layout=` with `0`, `1` or `2`, and `?time=` with a time such as `21:30`. Without them the page follows the date and the clock.

## Tests

```sh
npm run lint
npm test                          # maths, lessons, and attacks on the real store
npm run test:tools                # Python scripts
npx playwright install chromium   # once
npm run test:e2e                  # page and store together in a real browser
```

## Publishing

Every push to `main` runs all checks. If they pass, GitHub publishes the page to GitHub Pages and moves the `live-store` branch to the tested commit. Cloudflare watches that branch and publishes the store from it. No keys are stored in GitHub.

1. Make the repository public. Under **Settings > Pages**, choose **GitHub Actions** as the source.
2. Run the **Test and deploy** workflow from the **Actions** tab. It creates the `live-store` branch.
3. Run `npx wrangler deploy` once to create the store. In Cloudflare, open **machine-learning-playground-store > Settings > Builds > Connect** and choose this repository. Set the branch to `live-store`, keep `npx wrangler deploy` as the deploy command, and switch off preview builds.
4. If the store's address changes, put the new one in `.env.production` as `VITE_STORE_URL`, and push.

Without a store the page works with the example crowd, and saving is off.

## What is saved

Heights with weights, and minutes with their date. There are no names, accounts, cookies or exact times. The page shows the newest 500 people, and the store deletes minutes after 30 days.

## Security

- The store accepts only whole numbers within fixed limits, only from the page's own address, and at most 100 characters.
- Each network may save 10 numbers a day, and everybody together 300, so one person can't flood it. Somebody with many addresses could still use up a day's saves or push real numbers out of view. The store keeps 20,000 people, so they return once you delete the junk. For this count the store keeps a scrambled code of the network's address and deletes it after the day.
- The page's content security policy allows no inline scripts and no hosts except itself and the store.
- To delete a number, open the store's Durable Object in the Cloudflare dashboard and run SQL, such as `DELETE FROM people WHERE height = 220`.

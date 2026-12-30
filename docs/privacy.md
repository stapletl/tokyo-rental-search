# Privacy: what staff's AI may reach

The agency's MCP server (`mcp/agency.ts`) is an internal tool, for staff only. All clients, homes and numbers in it are examples. Its rules are written as if they were real, because an agency would build on them.

This design goes by the texts of the laws as of December 2026. It is not legal advice, and nobody has certified it. A lawyer should look at it before real data goes in.

## Who sees what

| Team | Clients | Counts | Homes |
| --- | --- | --- | --- |
| Sales | Their own only. Of colleagues' clients, how many a home suits | Not in their tools | All |
| Listings | None | Not in their tools | All |
| Marketing | None | Searches, guides and sources of inquiries, without names | All, and averages of them |
| Management | Those of the one colleague they name | The same as Marketing | All |

The server knows who is asking before the AI starts, and the AI can't change it. A tool of another team doesn't exist for it. For Sales, asking for a colleague's client gives the same answer as asking for nobody.

**Managers see clients** because they supervise Sales and stand in for someone who is away. They have to say whose clients they mean, so that nobody opens everyone's by asking for nothing, and each look is on record under the manager's own name. An agency that wants this tighter can take the first three tools out of `MAY.management` in `src/domain/agency/tools.ts`.

**Sales may see** a client's first name, what they look for, what they typed, how far their request has come, and the language they want a reply in. That is what it takes to help them.

**Nobody gets, because it isn't in the server:** contact details, nationality, residence status, age, family, health, employer, income, ID and contracts. The systems that need these keep them. Nothing can sort or turn down a client by them. The [agency page](https://tokyo-rental-search.loganstapleton.dev/staff) shows contracts as one more system, as it draws a complete setup. There too only Sales and managers could open them, in the same way.

## Rules in Japan, and what the code does

| Rule | What the code does |
| --- | --- |
| Use personal data only for the purpose people were told (Personal Information Protection Act, Art. 17, 18, 21) | A client's data is only there to find them a home. New homes are offered only to those who agreed to hear about them, and the day they agreed is kept |
| Keep it accurate, and delete it when it is no longer needed (Art. 22) | A closed request loses the client. Only the date, the source and how far it came stay, for the counts |
| Keep it safe, and supervise the staff who use it (Art. 23, 24; guidelines 10-3, 10-6) | Tools by team, clients by member of staff, managers who can look at a colleague's, and a record of each look at a client: who, when, which tool, which request. Never what was in it |
| Counts are not personal data if nothing leads back to a person (guidelines 2-8) | Counts under 5 are hidden, and so is a second one if the first could be worked out from the total. The law gives no number: 5 is this project's own choice |
| Brokers and their staff keep clients' secrets, also after they leave (Real Estate Brokerage Act, Art. 45, 75-3) | No names outside of Sales and its managers, and none in what the chats post or send |
| No ads for homes that are gone, or that mislead (Brokerage Act, Art. 32, and the ministry's notices on bait ads) | `check_homes` says whether a home is still open and may be advertised, and the server's instructions ask for it first. It also gives what an ad should say openly. Which points those are is this project's own choice |
| Marketing emails only to people who agreed, with who sent them and how to stop them (Anti-Spam Act, Art. 3, 4) | No tool sends anything. The emails in the chats are for readers who signed up, and say how to unsubscribe. An agency adds its name and address |

`average_rents` is about homes and names nobody. It gives no average of fewer than 5 homes either, as that would say more about one of them than about the area.

`src/domain/agency/agency.test.ts` holds the code to each of these that code can keep.

## Before real data goes in

- **The AI provider.** What a tool returns goes to the company that runs the AI. Its contract has to say that it doesn't train on it, as Japan's privacy commission [warned in 2023](https://www.ppc.go.jp/files/pdf/230602_alert_generative_AI_service.pdf). If it is abroad, the rules on data sent abroad apply too (Art. 25, 27, 28).
- **A sign-in.** Today `--team` and `--staff` are typed by whoever starts the server. Online they must come from the sign-in: see the [backlog](backlog.md#1-put-the-mcp-server-online-with-a-sign-in).
- **What people are told.** The privacy notice must name these uses, news about other homes among them.
- **What people type.** A request can say more than we ask, such as an illness. The client's own member of staff sees it, and so does the AI. Nothing filters it yet. It can also hold instructions meant for the AI. Our tools only read, so keep a person's yes before anything is sent through other tools.
- **Photos of a home.** They can show who lives there: family pictures, mail, a name at the door. Those in the chat about a new home show none of that. Someone has to look at each photo before the AI gets it, not only before it goes online.
- **What goes into other tools.** A calendar or a team chat may be open to colleagues who don't see clients here. In the chats on the staff page, events with a client's name are private, and what is posted names nobody. Our server can't enforce that: the calendar and the chat tool have to.
- **How long.** Decide when a request without news is closed, and how long the record of looks is kept. Today that record only goes to the terminal.
- **If something leaks.** Who reports it to the commission and to the people concerned, and how fast (Art. 26).
- **The law is changing.** An amendment was [promulgated on 17 July 2026](https://www.ppc.go.jp/news/press/2026/260717/) and mostly takes effect within two years. Among other things it brings fines, and rules for data of children under 16.

## Sources

[Personal Information Protection Act](https://laws.e-gov.go.jp/law/415AC0000000057), [its guidelines](https://www.ppc.go.jp/personalinfo/legal/guidelines_tsusoku/), [Real Estate Brokerage Act](https://laws.e-gov.go.jp/law/327AC1000000176), [Anti-Spam Act](https://laws.e-gov.go.jp/law/414AC0100000026), and the land ministry's [guide to personal data in real estate](https://www.mlit.go.jp/common/000215849.pdf).

# People and roles

Roles and role addresses only. Personal names, emails and phone numbers never go in this repository.

## Who manages what

| Part of the site | Who can use it | Who manages it |
|---|---|---|
| Council pages (home, members, documents, updates, sponsors) | Anyone | Page editors: usually the President and the Communications Director |
| Club directory | Anyone | Each club's page: its primary contacts on the exec sheet. The club list: the Community Relations Director |
| Club dashboard and task board | That club's execs, plus members they add | That club's execs |
| Club budgets | That club's execs | VP Finance |
| New club proposals and transition reports | Students (proposals), club execs (reports) | Community Relations Director |
| Room booking | Students | Western's Facilities Assistance, per campus |
| Research opportunities | Anyone reads; researchers submit without signing in | VP Academic (page editors can also approve) |
| Elections | Anyone reads; students nominate themselves | President, and the Chief Returning Officer if the Elections By-Law names one |
| MedFriend | Students | Open-Source Medicine and AI in Medicine club execs, in the MedFriend repository |
| Contact form | Anyone | The council addresses on the Contact list |
| Accounts, roles, email lists | | IT Director |

The IT Director can also do everything page editors, community admins, booking admins, the VP Academic and the VP Finance can, **except elections**: elections are the President's job, so the IT Director only gives out that role.

## Site roles

Set on `/admin/people/` by the IT Director. Every role ends at handover: see [the annual handover](../runbooks/annual-handover.md), step 4.

| Role on `/admin/people/` | Usually given to | Opens |
|---|---|---|
| Student | Everyone (the default) | MedFriend, room booking, club proposals, nominating in an election |
| Page editor | President, Communications Director | Edit the site; research approvals |
| Community admin | Community Relations Director | Clubs and exec roster; club forms |
| Booking admin | Facilities Assistance staff | Bookings |
| Research editor (VP Academic) | VP Academic | Research opportunities |
| Finance (VP Finance) | VP Finance | Budgets |
| Elections (President or CRO) | President, and the CRO if there is one | Elections |
| Site admin (IT Director) | hippoit@uwo.ca only | People, email recipients, and every admin page except Elections |

Club execs are not a role. Being on this year's exec sheet (uploaded on `/admin/clubs/`) is what lets someone into their club's dashboard, and the sheet's primary contacts can also edit the club's public page. Uploading a new sheet replaces last year's execs.

Allowed sign-in domains are meds.uwo.ca and uwo.ca, with the same access to every feature, plus emails approved on `/admin/people/`.

## Email lists

Set on `/admin/recipients/` by the IT Director. Staff notices are link-only, except contact messages.

| List | Who should be on it |
|---|---|
| Room bookings: London, Windsor | Facilities Assistance for that campus |
| Contact form | Council role addresses |
| Research opportunities | VP Academic |
| New club proposals | Community Relations Directors |
| Club transition reports | Community Relations Director Senior |
| Club budgets | VP Finance |
| Elections | President, and the CRO if there is one |

## Role addresses

| Role | Address | Notes |
|---|---|---|
| IT Director | hippoit@uwo.ca | Owns every account; the only site admin. |
| President | via the council | Co-holds the password manager. |
| Facilities Assistance, London | ssmdroom@uwo.ca | Western staff, not council. |
| Facilities Assistance, Windsor | schulichmedicine@uwindsor.ca | Western staff, not council. |
| Technical fallback | the previous IT Director, plus an Open-Source Medicine or AI in Medicine club exec | Help for the year after handover. |

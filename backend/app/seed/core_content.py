"""Names and words for the core sample data. Everyone here is made up."""

AGENTS = [
    ("Riley Brooks", "riley.brooks@accountable.example"),
    ("Sofia Marin", "sofia.marin@accountable.example"),
    ("Dev Patel", "dev.patel@accountable.example"),
    ("Tom Okoye", "tom.okoye@accountable.example"),
]

# Organization, industry, main contact, job title, other contacts (name, job title).
ORGANIZATIONS = [
    ("Harbor & Pine", "Hospitality", "Sam Carter", "Owner", [("Lucy Hart", "Restaurant Manager")]),
    ("Lantern Hotels", "Hospitality", "Elena Petrova", "Head of Operations", [("Ravi Shah", "Front Office Manager"), ("Clara Dunn", "Revenue Manager")]),
    ("Cobalt Ridge Roofing", "Construction", "Owen Walsh", "Managing Director", [("Megan Price", "Office Administrator")]),
    ("Northlight Dental", "Healthcare", "Priya Nair", "Practice Manager", [("James Rowe", "Reception Lead")]),
    ("Quarry Lane Brewing", "Food and drink", "Ben Adler", "Co-founder", [("Kit Morgan", "Taproom Manager")]),
    ("Kestrel Freight", "Logistics", "Jonas Weber", "Operations Director", [("Sara Lindgren", "Dispatch Supervisor"), ("Mo Haddad", "IT Coordinator")]),
    ("Fernhill Veterinary", "Healthcare", "Marcus Bell", "Practice Owner", [("Isla Grant", "Head Nurse")]),
    ("Bluebird Bakery", "Food and drink", "Ines Moreau", "Founder", [("Theo Blanc", "Shop Manager")]),
    ("Saltmarsh Studio", "Professional services", "Noah Kim", "Creative Director", [("Ellie Shaw", "Studio Manager")]),
    ("Oakhaven Care", "Healthcare", "Grace Lindqvist", "Finance Director", [("Patrick Doyle", "Care Home Manager"), ("Amara Eze", "Admin Lead")]),
    ("Stonebridge Accounting", "Professional services", "Aisha Rahman", "Partner", [("Victor Lowe", "Practice Administrator")]),
    ("Tallgrass Foods", "Food and drink", "Tomás Reyes", "Supply Chain Manager", [("Dana Fox", "Customer Service Lead")]),
    ("Greyfriars Property", "Real estate", "Daniel Osei", "Portfolio Manager", [("Holly Price", "Lettings Coordinator")]),
    ("Juniper Health", "Healthcare", "Hannah Okafor", "Chief Operating Officer", [("Felix Moran", "Clinic Coordinator"), ("Zara Ali", "Patient Services Lead")]),
    ("Brightwater Solar", "Energy", "Ana Costa", "General Manager", [("Rob Ellis", "Installations Manager")]),
    ("Marlowe Insurance", "Financial services", "Li Wei", "IT Director", [("Grace Turner", "Systems Analyst")]),
    ("Pennant Sports Club", "Education and leisure", "Leo Marsh", "Club Manager", [("Jade Collins", "Membership Secretary")]),
    ("Willow Creek Schools", "Education and leisure", "Fatima Haddad", "Business Manager", [("Owen Pryce", "Network Manager")]),
    ("Ironwood Joinery", "Manufacturing", "Ruth Adeyemi", "Owner", [("Sean Byrne", "Workshop Foreman")]),
    ("Foxglove Interiors", "Retail", "Maya Lund", "Showroom Manager", [("Ivy Bennett", "Sales Assistant")]),
    ("Copperline Electric", "Construction", "Carlos Vega", "Operations Manager", [("Nina Brooks", "Scheduler")]),
    ("Summit Trail Outfitters", "Retail", "Nora Hale", "Head of Ecommerce", [("Ash Turner", "Warehouse Lead")]),
    ("Alder & Finch Legal", "Professional services", "Yuki Tanaka", "Office Manager", [("Martin Cole", "Senior Associate")]),
    ("Redwood Print", "Manufacturing", "Peter Novak", "Plant Manager", [("Lena Fischer", "Production Planner")]),
]

# What each industry tends to run, so tickets match the customer.
INDUSTRY_AREAS = {
    "Hospitality": ["booking", "ordering", "network", "plan"],
    "Construction": ["network", "email", "plan", "website"],
    "Healthcare": ["portal", "booking", "network", "email"],
    "Food and drink": ["ordering", "website", "network", "plan"],
    "Logistics": ["network", "email", "portal", "plan"],
    "Professional services": ["email", "network", "website", "plan"],
    "Real estate": ["website", "email", "portal", "plan"],
    "Energy": ["portal", "website", "email", "network"],
    "Financial services": ["network", "email", "portal", "plan"],
    "Education and leisure": ["booking", "network", "website", "email"],
    "Manufacturing": ["network", "email", "plan", "ordering"],
    "Retail": ["ordering", "website", "network", "email"],
}

# Subject and the customer's first message, by area.
TOPICS = {
    "booking": [
        ("Booking page shows no free slots", "Since this morning the online booking page says there are no free slots for the next two weeks, but our calendar is mostly empty. Customers are phoning us instead."),
        ("Double bookings on Saturday", "Two customers were booked into the same slot on Saturday. The system should have blocked the second one. Can you look into how it happened?"),
        ("Confirmation emails not arriving", "Customers say they don't get the confirmation email after booking. A few checked their spam folders too."),
        ("Change cancellation window to 48 hours", "We'd like customers to be able to cancel online up to 48 hours before, instead of 24. Is that a setting we can change?"),
        ("Deposit not taken on new bookings", "New bookings are going through without the deposit being taken. This started after the weekend."),
        ("Add a new staff member to the booking calendar", "We have a new team member starting on Monday. Can you add her to the booking calendar with her working hours?"),
    ],
    "ordering": [
        ("Online orders stuck as pending", "Orders placed online since about 11am are stuck as pending and haven't reached the kitchen screen."),
        ("Card payments failing at checkout", "Several customers have told us their card was declined at checkout, but the same cards work in the shop."),
        ("Update menu prices", "We've sent over the new price list. Could the online menu be updated before Friday?"),
        ("Delivery radius too small", "The ordering site refuses addresses about three miles away. We deliver up to five miles."),
        ("Order printer not printing", "The order printer behind the counter has stopped printing new orders. It shows as online."),
        ("Discount code not applying", "The spring discount code is accepted but the total doesn't change."),
    ],
    "portal": [
        ("Patients can't log in to the portal", "A number of patients have said they can't log in to the portal. They get an error after entering their password."),
        ("Password reset link expired", "Customers say the password reset link has expired by the time they open it, sometimes within minutes."),
        ("Documents missing from customer portal", "Documents uploaded last week aren't showing in the portal for some customers."),
        ("Portal very slow this morning", "The portal is taking 20 to 30 seconds to load each page this morning."),
        ("Add a new user role for reception", "We'd like reception staff to be able to see appointments but not clinical notes. Can a role be set up for that?"),
        ("Two-factor codes not arriving", "Some users aren't getting the text message with their sign-in code."),
    ],
    "network": [
        ("Wi-Fi drops every afternoon", "The Wi-Fi drops for a few minutes most afternoons, usually around 3pm. Everyone loses their connection at once."),
        ("Office internet down", "The internet has been down in the main office since 8am. The router lights are orange."),
        ("VPN won't connect from home", "Staff working from home can't connect to the VPN. It worked fine on Friday."),
        ("New laptop needs setting up", "We have a new laptop for a starter next week. Can you set it up with the usual software and access?"),
        ("Printer offline for everyone", "The main office printer shows as offline on every computer."),
        ("Guest Wi-Fi password change", "Could you change the guest Wi-Fi password? The old one has been shared too widely."),
        ("Firewall blocking supplier website", "We can't reach our supplier's ordering website from the office, but it works on mobile data."),
    ],
    "email": [
        ("Emails going to spam", "Our emails to customers are ending up in their spam folders since last week."),
        ("Shared mailbox missing for new starter", "Our new starter can't see the shared accounts mailbox in Outlook."),
        ("Mailbox full warning", "I'm getting warnings that my mailbox is almost full. Can it be made bigger, or can old mail be archived?"),
        ("Suspicious email asking for a password", "Several of us got an email that looks like a Microsoft sign-in page asking for our password. One person may have entered theirs."),
        ("Calendar not syncing on phone", "My calendar on my phone has stopped showing new meetings."),
        ("Remove email access for a leaver", "A member of staff left on Friday. Please remove their email access and forward their mail to me."),
    ],
    "website": [
        ("Contact form not sending enquiries", "We haven't had an enquiry from the website contact form in two weeks, which is unusual. Is it working?"),
        ("Website showing a security warning", "Visitors are seeing a security warning when they open our website."),
        ("Update opening hours on the website", "Our opening hours are changing next month. Could the website be updated?"),
        ("Images not loading on product pages", "Some product pages show broken images instead of photos."),
        ("Website down", "Our website isn't loading at all. It just times out."),
        ("Add a new page for careers", "We'd like a careers page with our current vacancies. Text and photos attached."),
    ],
    "plan": [
        ("Question about our support plan renewal", "Our support plan renews next month. Can you confirm what's included and whether the price is changing?"),
        ("Request for monthly backup report", "Could we get a monthly report confirming our backups ran?"),
        ("Restore a deleted folder", "Someone deleted a folder from the shared drive yesterday afternoon. Can it be restored from backup?"),
        ("Schedule server updates out of hours", "Last week's updates restarted the server during the day. Can updates be scheduled for evenings?"),
        ("Add two users to our plan", "We're taking on two new staff. Please add them to our support plan."),
        ("Invoice query", "Our latest invoice seems to include a charge we didn't expect. Could you explain it?"),
    ],
}

REPLIES_FIRST = [
    "Thanks for letting us know. I'm looking into this now and will update you shortly.",
    "Thanks for reporting this. Could you tell me roughly when it started and whether it affects everyone?",
    "I've picked this up. Can you send a screenshot of what you see, so I can check the exact error?",
    "Thanks, I can see the problem on our side and I'm working on it.",
    "I've had a look and need one more detail: which device or browser are you using?",
    "Thanks for the detail. I'm checking the logs now and will come back to you within the hour.",
]

REPLIES_FOLLOW_UP = [
    "Thanks, that helps. I've made a change on our side. Could you try again and let me know?",
    "I've found the cause and applied a fix. Can you confirm it's working for you now?",
    "Thanks for checking. I've passed this to our engineers and will update you as soon as I hear back.",
    "That's useful. I've reset the configuration. Please try again when you have a moment.",
]

REPLIES_SOLVED = [
    "Good to hear it's working. I'll close this ticket now; reply any time if it comes back.",
    "Glad that's sorted. I'm marking this as solved.",
    "Thanks for confirming. This is now done, and I've added a note to your account.",
    "All done. Let us know if you need anything else.",
]

CUSTOMER_ANSWERS = [
    "It started yesterday afternoon and seems to affect everyone in the office.",
    "Screenshot attached. It's the same on every computer we've tried.",
    "We're using Chrome on Windows laptops, and some staff use iPhones.",
    "Just tried again and it's still happening, I'm afraid.",
    "It happened again this morning, around 9am.",
    "Thanks. Is there anything we need to do on our side?",
]

CUSTOMER_CONFIRMATIONS = [
    "That seems to have fixed it, thank you.",
    "Yes, it's working now. Thanks for the quick help.",
    "All good this end now. Thanks.",
]

NOTES = [
    "Checked the logs: errors started after last night's update.",
    "Same issue reported by another customer last month. See the fix in the runbook.",
    "Customer is on the premium plan, so this gets priority.",
    "Called the customer to confirm details. They're happy to wait until tomorrow.",
    "Asked the network vendor for an update; waiting on their reply.",
    "Likely a configuration change on their side. Will confirm before replying.",
]

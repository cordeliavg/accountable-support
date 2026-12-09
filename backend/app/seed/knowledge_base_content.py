"""The sample help articles, and which ticket subjects each one helps with."""

# Title, category, body, and the subjects of sample tickets the article answers.
ARTICLES: list[tuple[str, str, str, list[str]]] = [
    (
        "Booking page shows no free slots",
        "Bookings",
        """When the booking page says there are no free slots but the calendar is mostly empty, the cause is almost always the availability rules rather than the bookings themselves.

Check these in order:

1. Open the booking admin and go to Availability. Make sure each staff member has working hours set for the coming weeks. A blank week means no slots.
2. Look for a closure or holiday that covers more days than intended. An end date in the wrong year is a common mistake.
3. Check the minimum notice setting. If it was changed from hours to days, the next few days disappear from the page.
4. Clear the booking page cache from Settings, then reload the page in a private browser window.

If slots still don't show, note one date and time that should be free and pass it to the developers with the customer's booking page address.""",
        ["Booking page shows no free slots", "Add a new staff member to the booking calendar"],
    ),
    (
        "Stopping double bookings",
        "Bookings",
        """Two bookings in the same slot usually happen when two customers check out within a few seconds of each other, or when a slot was edited by hand while someone was booking.

What to do now:

1. Find both bookings in the admin and confirm which one was made first. That customer keeps the slot.
2. Contact the second customer with two or three alternative times. Offer to waive any deposit if they're unhappy.

To stop it happening again, check that "Hold slot during checkout" is switched on under Settings, Bookings. It reserves the slot for ten minutes while a customer pays. If it's already on, send the two booking references to the developers so they can check the logs.""",
        ["Double bookings on Saturday"],
    ),
    (
        "Booking confirmation emails not arriving",
        "Bookings",
        """Ask the customer for one booking reference and the email address they used, then:

1. Search the booking admin for the reference and open Messages. If the confirmation shows as sent, the problem is delivery, not the booking system.
2. If it shows as sent, check the sending domain's SPF and DKIM records. See "Emails going to spam" for how.
3. If it shows as not sent, check that the email template is switched on and that the sender address hasn't been changed.

You can resend a confirmation from the booking's Messages tab once the cause is fixed.""",
        ["Confirmation emails not arriving"],
    ),
    (
        "Changing booking rules: cancellation window and deposits",
        "Bookings",
        """Customers can change most booking rules themselves, but it's quicker if we do it on a call with them.

Cancellation window: Settings, Bookings, Cancellations. Enter the number of hours before the booking when online cancellation closes. Changes apply to new bookings only.

Deposits: Settings, Payments. Check that "Take a deposit" is on and that the payment account is still connected. A disconnected account shows a yellow warning, and bookings then go through without a deposit. Reconnecting needs the customer's payment provider login, so arrange a short call.

After any change, make a test booking and cancel it, so you can tell the customer it works.""",
        ["Change cancellation window to 48 hours", "Deposit not taken on new bookings"],
    ),
    (
        "Online orders stuck as pending",
        "Online ordering",
        """Pending means the order was paid but hasn't been sent to the kitchen screen or printer.

1. Open the ordering admin and check the Kitchen connection status. If it says offline, ask the customer to restart the kitchen screen or tablet.
2. If it's online, open one pending order and choose Resend to kitchen. If that works, resend the rest.
3. If orders still stick, check the status page of the payment provider. A delay there holds orders in pending until the payment is confirmed.

Tell the customer how many orders were affected so they can call those customers if needed.""",
        ["Online orders stuck as pending", "Order printer not printing"],
    ),
    (
        "Card payments failing at checkout",
        "Online ordering",
        """When cards are declined online but work in the shop, the online payment account is usually the cause.

1. Sign in to the payment provider dashboard and look at the declined payments. The decline reason is shown on each one.
2. "Authentication required" means 3D Secure isn't completing. Check the checkout is up to date and not blocked by a browser add-on.
3. "Account restricted" means the provider needs something from the customer, often an updated ID document or bank detail. The customer has to do this themselves; send them the link from the dashboard.
4. For discount codes that are accepted but don't change the total, check the code's start and end dates and the minimum order value.""",
        ["Card payments failing at checkout", "Discount code not applying"],
    ),
    (
        "Updating menus, prices and delivery areas",
        "Online ordering",
        """Price and menu changes are part of every support plan.

Menus and prices: import the customer's price list under Menu, Import. Check five or six items by hand afterwards, especially items with options.

Delivery area: Settings, Delivery. The radius is in miles from the shop's postcode. If the customer delivers further in some directions than others, draw a custom area instead.

Schedule changes for the evening before they take effect, and let the customer know when they're live.""",
        ["Update menu prices", "Delivery radius too small"],
    ),
    (
        "Portal sign-in problems",
        "Portals and sign-in",
        """Most sign-in tickets fall into one of three groups.

Error after entering a password: check the portal's status page first. If several users at one customer are affected at once, treat it as an outage and raise the priority to Urgent.

Reset link expired: reset links last 30 minutes. If users say they expire sooner, ask whether their email is scanned by a security filter that opens links before the user does. The customer's IT team can allow the portal's address.

Two-factor codes not arriving: check the user's mobile number in the portal admin. Texts to numbers without the country code can fail. Users can switch to an authenticator app from their profile.""",
        ["Patients can't log in to the portal", "Password reset link expired", "Two-factor codes not arriving"],
    ),
    (
        "Portal pages slow or documents missing",
        "Portals and sign-in",
        """Slow pages: ask which pages are slow and since when. Check the portal's status page and the server dashboard. If response times are high for every customer, tell the developers straight away.

Missing documents: documents are only shown to users whose role can see that folder. Open the document in the admin and check its folder and who it's shared with. Uploads that failed part way show a red marker and need uploading again.

Roles: to give a group of users access to some areas but not others, such as reception staff who can see appointments but not clinical notes, create a role under Users, Roles and copy the nearest existing one.""",
        ["Documents missing from customer portal", "Portal very slow this morning", "Add a new user role for reception"],
    ),
    (
        "Wi-Fi drops and office internet outages",
        "Network and Wi-Fi",
        """Start by finding out whether it's the whole office or a few devices.

Whole office down: check the router lights. Orange or red usually means the line is down. Check the internet provider's status page and raise a fault with them; give the customer the fault reference.

Wi-Fi drops at the same time each day: look at the access point logs for that time. Common causes are a scheduled restart, a firmware update or interference from a neighbour on the same channel. Move the access points to a fixed, less busy channel.

Printer offline for everyone: the printer has probably taken a new address. Give it a fixed address on the router and re-add it on the computers.""",
        ["Wi-Fi drops every afternoon", "Office internet down", "Printer offline for everyone"],
    ),
    (
        "VPN, firewall and guest Wi-Fi changes",
        "Network and Wi-Fi",
        """VPN won't connect: ask for the exact error. If several people are affected from the same day, check whether the VPN certificate expired or the firewall was updated. One person on their own usually needs their VPN app reinstalling.

Firewall blocking a website: check the firewall's web filter log for the site's address. Add it to the allow list only if the customer confirms it's a site they trust.

Guest Wi-Fi password: change it on the controller, not on each access point. Send the new password to the customer contact only, never in a ticket reply that other people are copied on.""",
        ["VPN won't connect from home", "Firewall blocking supplier website", "Guest Wi-Fi password change"],
    ),
    (
        "Emails going to spam",
        "Email",
        """When a customer's emails start landing in spam, check the domain's sending records.

1. Look up the domain's SPF record and make sure it includes every service that sends mail for them, such as their email provider, booking system and newsletter tool.
2. Check DKIM is switched on in their email provider.
3. Check there's a DMARC record. Start with p=none if there isn't one.
4. Send a test email to a mail tester and share the score with the customer.

Changes to DNS records can take a few hours to take effect.""",
        ["Emails going to spam", "Contact form not sending enquiries"],
    ),
    (
        "Mailboxes for starters and leavers",
        "Email",
        """Starters: create the account, add the licence and add them to the shared mailboxes their role needs. Shared mailboxes can take up to an hour to appear in Outlook. Set up their laptop at the same time if they have one.

Leavers: block sign-in straight away, then convert the mailbox to a shared mailbox so mail is kept. Give the manager access and set up forwarding if they asked for it. Remove the licence after 30 days.

Full mailboxes: switch on the online archive before buying more storage. Phones that stop syncing the calendar usually need the account removing and adding again.""",
        [
            "Shared mailbox missing for new starter",
            "Remove email access for a leaver",
            "Mailbox full warning",
            "Calendar not syncing on phone",
            "New laptop needs setting up",
        ],
    ),
    (
        "Suspicious emails and entered passwords",
        "Email",
        """Treat any report of a fake sign-in page as High priority, and Urgent if someone entered their password.

If someone entered a password:

1. Reset the password and sign them out of every session.
2. Check the account's sign-in log and inbox rules for anything they didn't set up, such as forwarding to an outside address.
3. Make sure two-factor sign-in is switched on.

Then remove the email from every mailbox and block the sender. Write a short note on the ticket of what was found, so the customer has a record.""",
        ["Suspicious email asking for a password"],
    ),
    (
        "Website down or showing a security warning",
        "Websites",
        """Website down: check the hosting status page and whether the domain has expired. An expired domain is the most common cause for small sites.

Security warning: the site's certificate has usually expired or doesn't cover the address the visitor used, such as the address without "www". Renew or reissue the certificate from the hosting panel.

Broken images on some pages: images over the upload limit can fail without an error. Ask for the original files and upload them again at a smaller size.

Small content changes, such as opening hours or a new page, are part of the support plan. Agree the wording with the customer before it goes live.""",
        [
            "Website down",
            "Website showing a security warning",
            "Images not loading on product pages",
            "Update opening hours on the website",
            "Add a new page for careers",
        ],
    ),
    (
        "Backups, restores and update schedules",
        "Support plans and backups",
        """Restoring files: backups run every night and are kept for 30 days. Ask which folder, roughly when it was deleted and where to restore it. Restore to a new folder first if the customer isn't sure, so nothing is overwritten.

Backup reports: monthly reports can be switched on per customer in the backup console. They go to the main contact.

Updates: servers install updates on Sundays at 10pm by default. If a server restarted during the day, check that the update window wasn't reset by a recent change.""",
        ["Restore a deleted folder", "Request for monthly backup report", "Schedule server updates out of hours"],
    ),
    (
        "Support plan renewals, users and invoices",
        "Support plans and backups",
        """Renewals: plans renew yearly. The renewal letter goes out six weeks before with any price change. Point customers to it, and pass questions about price to the account manager.

Adding users: each plan covers a number of users. Adding users is charged from the next month. Confirm the names and start dates in writing before adding them.

Invoice questions: check the invoice lines against the plan and any extra work logged that month. If a charge is wrong, say so and ask the accounts team to send a credit note.""",
        ["Question about our support plan renewal", "Add two users to our plan", "Invoice query"],
    ),
]

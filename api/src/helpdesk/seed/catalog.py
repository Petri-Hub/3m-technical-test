from dataclasses import dataclass
from typing import Final

from helpdesk.core.security import Role
from helpdesk.features.auth.service import DEMO_EMPLOYEE_EMAIL, DEMO_SUPPORT_EMAIL
from helpdesk.features.tickets.models import Category, Priority


@dataclass(frozen=True)
class SeedUser:
    email: str
    name: str
    role: Role


@dataclass(frozen=True)
class SeedEdit:
    title: str | None = None
    description: str | None = None
    category: Category | None = None
    priority: Priority | None = None


@dataclass(frozen=True)
class SeedTicket:
    title: str
    description: str
    category: Category
    priority: Priority
    edit: SeedEdit | None = None


SEED_USERS: Final[tuple[SeedUser, ...]] = (
    SeedUser(email=DEMO_EMPLOYEE_EMAIL, name="Clara Mendes", role=Role.EMPLOYEE),
    SeedUser(email="diego.castro@helpdesk.example", name="Diego Castro", role=Role.EMPLOYEE),
    SeedUser(email="hana.sato@helpdesk.example", name="Hana Sato", role=Role.EMPLOYEE),
    SeedUser(email="liam.brennan@helpdesk.example", name="Liam Brennan", role=Role.EMPLOYEE),
    SeedUser(email="nadia.okafor@helpdesk.example", name="Nadia Okafor", role=Role.EMPLOYEE),
    SeedUser(email="tomas.novak@helpdesk.example", name="Tomas Novak", role=Role.EMPLOYEE),
    SeedUser(email=DEMO_SUPPORT_EMAIL, name="Sofia Almeida", role=Role.SUPPORT),
    SeedUser(email="omar.farouk@helpdesk.example", name="Omar Farouk", role=Role.SUPPORT),
    SeedUser(email="priya.nair@helpdesk.example", name="Priya Nair", role=Role.SUPPORT),
)


SEED_TICKETS: Final[tuple[SeedTicket, ...]] = (
    SeedTicket(
        title="VPN drops every ten minutes",
        description=(
            "The corporate VPN client disconnects roughly every ten minutes when working from "
            "home. Reconnecting works right away, but SSH sessions and staging tunnels break "
            "each time."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
        edit=SeedEdit(
            description=(
                "The corporate VPN client disconnects roughly every ten minutes when working from "
                "home. Reconnecting works right away, but SSH sessions and staging tunnels break "
                "each time. Error log shows TLS handshake timeout on gateway eu-west-2."
            ),
        ),
    ),
    SeedTicket(
        title="Projector in meeting room 3B won't turn on",
        description=(
            "The ceiling projector in room 3B stays blank even after switching the wall control "
            "panel on. The amber lamp indicator blinks three times and then goes dark."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="November payslip shows the wrong overtime",
        description=(
            "My November payslip lists four overtime hours instead of the twelve approved in the "
            "time-tracking portal for the release weekend. Please review and issue an adjustment."
        ),
        category=Category.HR,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="SSO login loop on internal wiki",
        description=(
            "Signing into the engineering wiki redirects back to the identity provider endlessly "
            "in both Chrome and Firefox. Clearing cookies did not resolve the redirect loop."
        ),
        category=Category.IT,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Laptop battery swells slightly near trackpad",
        description=(
            "The bottom case of my work laptop no longer sits flat on the desk and the trackpad "
            "click feels stiff. I stopped charging it and need a safe replacement unit."
        ),
        category=Category.IT,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Production read-only analytics role missing",
        description=(
            "I was moved to the billing squad last Monday, and my account still lacks read-only "
            "access to the warehouse views needed for weekly reconciliation."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Second monitor flickers through USB-C dock",
        description=(
            "Desk 4-18 has a USB-C dock that drops the DisplayPort signal every few minutes when "
            "both external monitors are active. Swapping the cable did not stop the flicker."
        ),
        category=Category.IT,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="GitHub organization invite expired before acceptance",
        description=(
            "The organization invite sent during onboarding expired while I was waiting for my "
            "hardware key to arrive. Please resend the invite to my company email."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Cannot print double-sided on floor 4 multifunction printer",
        description=(
            "Sending a duplex print job to MFP-4N outputs single-sided pages even when duplex is "
            "checked in the print dialog. The tray settings on the printer display look normal."
        ),
        category=Category.IT,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Shared finance mailbox missing from Outlook sidebar",
        description=(
            "After the password rotation yesterday morning, the invoices@ shared mailbox vanished "
            "from my desktop client. Webmail still shows the older folders as read-only."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
        edit=SeedEdit(
            priority=Priority.URGENT,
            description=(
                "After the password rotation yesterday morning, the invoices@ shared mailbox "
                "vanished from my desktop client. Vendor payment approvals are blocked until "
                "access is restored."
            ),
        ),
    ),
    SeedTicket(
        title="Request Docker Desktop license for data science workstation",
        description=(
            "Our local model evaluation workflow now runs inside containers. Please assign a "
            "company seat so I can pull images from the internal registry."
        ),
        category=Category.IT,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Conference room webcam frozen in video calls",
        description=(
            "The wide-angle camera mounted above the display in room 2A freezes on the first "
            "frame whenever someone joins a call. Unplugging the USB hub fixes it for five "
            "minutes."
        ),
        category=Category.IT,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Hardware security key needs to be enrolled as backup",
        description=(
            "I picked up a second FIDO2 key from reception and need it registered on my SSO "
            "profile before traveling next week."
        ),
        category=Category.IT,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Slow Wi-Fi throughput in east wing quiet zone",
        description=(
            "Download speeds in the east wing booths drop below 2 Mbps every afternoon while "
            "colleagues near the kitchen get full speed. Packet loss spikes during screen shares."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Calendar invites to external clients bounce with SPF error",
        description=(
            "Two external partners received bounce notices saying our calendar relay failed SPF "
            "alignment. Regular email threads to the same domains deliver normally."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Slack notifications delayed by several minutes on macOS",
        description=(
            "Desktop alerts only appear after clicking into the Slack window since the last OS "
            "patch. Focus mode is turned off and notification permissions are enabled."
        ),
        category=Category.IT,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Staging database tunnel refuses public key",
        description=(
            "Connecting through the bastion host returns permission denied after my SSH "
            "certificate rolled over. My local key fingerprint matches what is listed in the "
            "directory."
        ),
        category=Category.IT,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Install Figma desktop and grant viewer seat",
        description=(
            "I need read access to the Q1 product specs in Figma to review handoff dimensions. "
            "A viewer seat is sufficient for my role."
        ),
        category=Category.IT,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Laptop microphone picks up constant static on calls",
        description=(
            "Teammates hear loud crackling whenever I unmute using the built-in mic array. "
            "Bluetooth headsets work cleanly, so the issue seems isolated to the internal input."
        ),
        category=Category.IT,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Password manager vault refuses biometric unlock",
        description=(
            "Touch unlock stopped responding inside the browser extension after yesterday's "
            "update, requiring the master passphrase on every tab."
        ),
        category=Category.IT,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Provision test account for mobile QA device",
        description=(
            "QA needs a dedicated non-admin test account synced to the staging identity group for "
            "the shared Android handset."
        ),
        category=Category.IT,
        priority=Priority.MEDIUM,
        edit=SeedEdit(
            description=(
                "QA needs a dedicated non-admin test account synced to the staging identity group "
                "for both the shared Android handset and the iPad mini."
            ),
        ),
    ),
    SeedTicket(
        title="CI runner artifact upload fails with 403",
        description=(
            "Build jobs on the reporting repository started failing at the coverage upload step "
            "this morning with a 403 response from the artifact bucket."
        ),
        category=Category.IT,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Replacement ergonomic mouse for desk 2-09",
        description=(
            "The scroll wheel on my current wireless mouse skips lines and double-clicks "
            "intermittently. Please issue a standard replacement mouse."
        ),
        category=Category.IT,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Archive former project mailing list",
        description=(
            "The orion-migration@ mailing list is no longer active after launch. Please set it to "
            "read-only archive mode while keeping message history searchable."
        ),
        category=Category.IT,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Air conditioning stuck on cold in floor 3 north",
        description=(
            "The north open-plan zone on floor 3 has been around 17°C all morning even though the "
            "wall thermostat is set to 22°C. Several people had to move to meeting rooms."
        ),
        category=Category.FACILITIES,
        priority=Priority.HIGH,
        edit=SeedEdit(
            description=(
                "The north open-plan zone on floor 3 has been around 17°C all morning even though "
                "the wall thermostat is set to 22°C. Vents above desks 3-10 through 3-16 are "
                "blowing continuously."
            ),
        ),
    ),
    SeedTicket(
        title="Badge reader at garage B2 entrance does not beep",
        description=(
            "Tapping any employee badge on the B2 stairwell door produces no light or unlock "
            "click. Everyone currently has to walk up to the main lobby ramp."
        ),
        category=Category.FACILITIES,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Standing desk motor jammed at full height",
        description=(
            "Desk 3-04 displays error E07 on the keypad and will not lower below 118 cm. Holding "
            "the reset button for ten seconds did not clear the fault."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Water leak under floor 2 pantry sink",
        description=(
            "There is a slow drip from the P-trap inside the cabinet beneath the floor 2 pantry "
            "sink. We placed a bucket underneath and turned off the under-sink valve."
        ),
        category=Category.FACILITIES,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Replace flickering LED panel above design tables",
        description=(
            "The overhead panel nearest the window in the design bay strobes noticeably after "
            "thirty minutes and causes eye strain during afternoon reviews."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Meeting room 1C door latch fails to catch",
        description=(
            "The glass door to room 1C swings back open unless pushed firmly. Confidential calls "
            "are hard to hold until the strike plate is realigned."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Espresso machine grinder clogged in main kitchen",
        description=(
            "The bean hopper is full, but the grinder stops after two seconds with a clean-burr "
            "warning on the display."
        ),
        category=Category.FACILITIES,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Request footrest and monitor arm for desk 4-03",
        description=(
            "Following the ergonomics check-in, I would like a single monitor arm and an "
            "adjustable footrest installed at desk 4-03."
        ),
        category=Category.FACILITIES,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Whiteboard markers and eraser missing in room 4A",
        description=(
            "All four markers in room 4A are dry and the magnetic eraser is missing before "
            "tomorrow's architecture workshop."
        ),
        category=Category.FACILITIES,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Bike rack access card not working at side gate",
        description=(
            "My employee badge opens the main turnstiles and floor 3, but flashes red at the "
            "courtyard bicycle gate."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Loose power strip under conference table in room 2D",
        description=(
            "The recessed power box in the center of room 2D sits crooked and one outlet sparks "
            "lightly when plugging in a laptop adapter. Please inspect and lock it out if needed."
        ),
        category=Category.FACILITIES,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Restock first-aid cabinet on floor 4",
        description=(
            "The adhesive bandages and antiseptic wipes in the floor 4 hallway cabinet are almost "
            "empty after last week's office move."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Noise from elevator shaft rattling in phone booth 2",
        description=(
            "A metallic rattle resonates inside phone booth 2 whenever the east elevator passes "
            "floor 3. Acoustic seal along the back panel appears loose."
        ),
        category=Category.FACILITIES,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Reserve loading dock for Thursday equipment delivery",
        description=(
            "Six pallets of replacement monitors arrive Thursday between 09:00 and 11:00. Please "
            "book the service elevator and notify building security."
        ),
        category=Category.FACILITIES,
        priority=Priority.MEDIUM,
        edit=SeedEdit(
            title="Reserve loading dock for Friday equipment delivery",
            description=(
                "Carrier rescheduled delivery to Friday between 09:00 and 11:00. Six pallets of "
                "replacement monitors still need the service elevator and security clearance."
            ),
        ),
    ),
    SeedTicket(
        title="Update home address for tax withholding documents",
        description=(
            "I moved to a new apartment last week and updated my profile in the HR portal, but "
            "the tax withholding preview still displays my previous street address."
        ),
        category=Category.HR,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Add newborn dependent to health insurance plan",
        description=(
            "Our daughter was born on Tuesday and I have the birth certificate ready to upload. "
            "Please open the qualifying life event form so she is covered within the 30-day "
            "window."
        ),
        category=Category.HR,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Vacation balance did not roll over from last cycle",
        description=(
            "The leave tracker shows zero carried-over days even though five unused days were "
            "approved for rollover in October."
        ),
        category=Category.HR,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Request employment verification letter for rental lease",
        description=(
            "My new landlord requested a signed employment and income verification letter on "
            "company letterhead by Friday afternoon."
        ),
        category=Category.HR,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Commuter transit card top-up missing this month",
        description=(
            "The monthly transit allowance usually loads on the first business day, but my card "
            "balance has not updated yet."
        ),
        category=Category.HR,
        priority=Priority.MEDIUM,
        edit=SeedEdit(
            priority=Priority.HIGH,
            description=(
                "The monthly transit allowance usually loads on the first business day, but my "
                "card balance is still empty and runs out tomorrow morning."
            ),
        ),
    ),
    SeedTicket(
        title="Clarify learning stipend eligibility for conference ticket",
        description=(
            "I would like to attend an engineering reliability workshop in March using my annual "
            "learning budget. Can HR confirm whether travel is covered under the same cap?"
        ),
        category=Category.HR,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Onboarding checklist still lists incomplete security module",
        description=(
            "I completed the annual data privacy course on Monday and saved the completion "
            "certificate, yet the HR dashboard keeps sending overdue reminders."
        ),
        category=Category.HR,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Correct bank routing number before next payroll run",
        description=(
            "I switched checking accounts this month and need to confirm the new direct-deposit "
            "details are active before payroll closes on the 25th."
        ),
        category=Category.HR,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Dental plan member card never arrived by mail",
        description=(
            "Enrollment went through six weeks ago, and I have a dental appointment next week "
            "without a policy number or digital card."
        ),
        category=Category.HR,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Schedule ergonomics assessment for remote home office",
        description=(
            "I work remotely three days a week and would like to book the virtual ergonomics "
            "review included in the hybrid work benefit."
        ),
        category=Category.HR,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Manager approval stuck on parental leave request",
        description=(
            "My manager approved my February parental leave dates yesterday, but the workflow "
            "status still reads Pending HR Review with no confirmation email."
        ),
        category=Category.HR,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Update preferred display name in company directory",
        description=(
            "Please update my display name in the internal directory and org chart to match the "
            "shortened first name I use with colleagues."
        ),
        category=Category.HR,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Visitor badges for three customer audit guests",
        description=(
            "Three guests from Northwind Logistics arrive Tuesday at 10:00 for a half-day "
            "compliance review. Please pre-print visitor badges and reserve guest Wi-Fi vouchers."
        ),
        category=Category.OTHER,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Reimburse client workshop train tickets",
        description=(
            "The expense tool rejected my PDF train receipt because the currency field defaulted "
            "to USD instead of EUR. Please help unlock the report for resubmission."
        ),
        category=Category.OTHER,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Order catering for quarterly product demo afternoon",
        description=(
            "We expect roughly forty attendees for next Thursday's internal demo session and need "
            "coffee, fruit and vegetarian sandwiches arranged by 14:30."
        ),
        category=Category.OTHER,
        priority=Priority.MEDIUM,
        edit=SeedEdit(
            description=(
                "We expect roughly fifty attendees for next Thursday's internal demo session and "
                "need coffee, fruit, gluten-free snacks and vegetarian sandwiches arranged by "
                "14:30."
            ),
        ),
    ),
    SeedTicket(
        title="Courier pickup for signed vendor contract",
        description=(
            "Legal has a sealed envelope ready at reception that needs same-day courier delivery "
            "to our downtown notary office before 16:00."
        ),
        category=Category.OTHER,
        priority=Priority.URGENT,
    ),
    SeedTicket(
        title="Renew team subscription to industry standards library",
        description=(
            "Our shared compliance reference subscription expires at the end of the month. Please "
            "route the renewal invoice to the operations cost center."
        ),
        category=Category.OTHER,
        priority=Priority.MEDIUM,
    ),
    SeedTicket(
        title="Lost notebook left in auditorium after town hall",
        description=(
            "I left a dark blue spiral notebook near the third row during Friday's all-hands "
            "meeting. Please let me know if it turned up at reception lost-and-found."
        ),
        category=Category.OTHER,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Request company welcome hoodies for three new hires",
        description=(
            "Three engineers join the platform team on Monday (sizes S, M and L). Please set "
            "aside welcome kits so we can place them on their desks."
        ),
        category=Category.OTHER,
        priority=Priority.LOW,
    ),
    SeedTicket(
        title="Approve vendor onboarding form for translation agency",
        description=(
            "Product documentation needs a Spanish localization batch next sprint, and the "
            "agency's tax form has been waiting in procurement intake for four days."
        ),
        category=Category.OTHER,
        priority=Priority.HIGH,
    ),
    SeedTicket(
        title="Book airport shuttle for visiting regional lead",
        description=(
            "Our regional operations lead lands Monday at 07:45 and needs ground transport booked "
            "to the main office before the 09:30 planning kick-off."
        ),
        category=Category.OTHER,
        priority=Priority.MEDIUM,
        edit=SeedEdit(
            description=(
                "Our regional operations lead's flight was delayed to Monday at 08:30. Please "
                "update the airport shuttle pickup time accordingly."
            ),
        ),
    ),
    SeedTicket(
        title="Print laminated fire-warden floor maps for floor 3",
        description=(
            "After rearranging the floor 3 pods, the evacuation signs near both staircases need "
            "updated laminated maps."
        ),
        category=Category.OTHER,
        priority=Priority.MEDIUM,
    ),
)

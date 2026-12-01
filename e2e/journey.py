"""
End-to-end journey test for HostLedger.

Runs a new host through the whole product in a real browser: sign up, add a property, import
Airbnb and Booking.com CSVs (and re-import to check deduplication), add a booking from an email and
one by hand, submit and pay a levy return, add an expense, change password, sign out and back in,
and check that a second account can't see the first one's data.

    pip install playwright && playwright install chromium
    npm run build && npm start          # in another terminal
    python e2e/journey.py               # BASE_URL=http://localhost:3000 by default
"""
import os, re, time, sys
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('BASE_URL','http://localhost:3000')
S=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','samples')+os.sep
stamp=str(int(time.time()))
email=f'host{stamp}@example.com'
log=lambda m: print('✓', m, flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None)
    ctx=b.new_context(viewport={'width':1366,'height':900}); pg=ctx.new_page()
    pg.set_default_timeout(90000)
    errors=[]
    pg.on('pageerror', lambda e: errors.append(str(e)))
    # 1 signup
    pg.goto(BASE+'/signup', wait_until='networkidle'); pg.fill('#name','Kirsty Test'); pg.fill('#email',email); pg.fill('#password','short')
    pg.click('button[type=submit]'); expect(pg.locator('#password')).to_be_visible()
    pg.fill('#password','correct-horse-9'); pg.click('button[type=submit]')
    pg.wait_for_url(re.compile(r'/dashboard/properties/new\?welcome=1')); pg.wait_for_load_state('networkidle'); log('signup -> add property')
    # 2 property with postcode suggestion
    pg.fill('#name','Leith Flat'); pg.fill('#postcode','EH6 6QW')
    pg.get_by_role('button', name='Use it').click()
    expect(pg.locator('#jurisdictionId')).to_have_value('edinburgh')
    pg.fill('#licenceNumber','EH-99999-F'); pg.fill('#licenceExpiry','2027-01-20')
    pg.get_by_role('button', name='Add property').click()
    pg.wait_for_url(re.compile(r'/dashboard/properties/[\w-]+\?created=1'))
    prop_url=pg.url.split('?')[0]; log('property created '+prop_url)
    # 3 import airbnb csv
    pg.goto(BASE+'/dashboard/import', wait_until='networkidle')
    pg.set_input_files('input[type=file]', S+'airbnb-reservations.csv')
    expect(pg.get_by_text('Check before importing')).to_be_visible()
    expect(pg.get_by_text('Read as a Airbnb reservations export', exact=False)).to_be_visible()
    pg.get_by_role('button', name=re.compile(r'Import 5 bookings')).click()
    expect(pg.get_by_text('Imported 5 new bookings')).to_be_visible(); log('airbnb import 5 new')
    # 4 reimport -> updates
    pg.set_input_files('input[type=file]', S+'airbnb-reservations.csv')
    expect(pg.get_by_text('5 to update', exact=False)).to_be_visible()
    pg.get_by_role('button', name=re.compile(r'Import 5 bookings')).click()
    expect(pg.get_by_text('Imported 0 new bookings and updated 5')).to_be_visible(); log('re-import deduped')
    # 5 booking.com
    pg.set_input_files('input[type=file]', S+'booking-com-reservations.csv')
    expect(pg.get_by_text('Check before importing')).to_be_visible()
    pg.get_by_role('button', name=re.compile(r'Import 4 bookings')).click()
    expect(pg.get_by_text('Imported 4 new bookings')).to_be_visible(); log('booking.com import')
    # 6 email
    pg.goto(BASE+'/dashboard/email', wait_until='networkidle')
    pg.fill('#email-text', open(S+'airbnb-confirmation-email.txt').read())
    pg.get_by_role('button', name='Read email').click()
    expect(pg.locator('#checkIn')).to_have_value('2027-01-15')
    expect(pg.locator('#checkOut')).to_have_value('2027-01-19')
    expect(pg.locator('#accommodation')).to_have_value('420.00')
    expect(pg.locator('main aside').get_by_text('£23.25').first).to_be_visible()  # (420+45) x 5%
    pg.get_by_role('button', name='Add booking').click()
    pg.wait_for_url(re.compile(r'/dashboard/bookings\?saved=1')); log('email booking added')
    # 7 manual booking with live preview (Edinburgh festival, 7 nights, capped)
    pg.goto(BASE+'/dashboard/bookings/new', wait_until='networkidle')
    pg.fill('#checkIn','2027-08-02'); pg.fill('#checkOut','2027-08-09'); pg.fill('#bookingDate','2026-11-30')
    pg.fill('#accommodation','1400'); pg.fill('#cleaningFee','50'); pg.fill('#guestName','Phone Guest')
    expect(pg.locator('main aside').get_by_text('£52.50').first).to_be_visible()  # 5/7 of 1400 = 1000 + 50 = 1050 x 5%
    pg.fill('#nightly','300,300,200,200,100,150,150')
    expect(pg.locator('main aside').get_by_text('£57.50').first).to_be_visible()  # 1100+50 = 1150 x 5%
    pg.get_by_role('button', name='Add booking').click()
    pg.wait_for_url(re.compile(r'/dashboard/bookings\?saved=1')); log('manual booking with nightly prices')
    # validation: checkout before checkin
    pg.goto(BASE+'/dashboard/bookings/new', wait_until='networkidle')
    pg.fill('#checkIn','2027-03-05'); pg.fill('#checkOut','2027-03-01'); pg.fill('#accommodation','100')
    pg.get_by_role('button', name='Add booking').click()
    expect(pg.get_by_text('Check-out must be after check-in.')).to_be_visible(); log('validation error shown')
    # 8 returns: Q4 2026 in progress, Q3 file + pay
    pg.goto(BASE+'/dashboard/returns', wait_until='networkidle')
    expect(pg.get_by_role('link', name='Edinburgh, Oct–Dec 2026')).to_be_visible()
    pg.get_by_role('link', name='Edinburgh, Jul–Sep 2026').click()
    pg.get_by_role('button', name='Mark as submitted').click()
    pg.fill('#filing-ref','EVL-TEST-1'); pg.get_by_role('button', name='Save as submitted').click()
    expect(pg.get_by_text('SUBMITTED', exact=True)).to_be_visible()
    pg.get_by_role('button', name='Mark as paid').click()
    expect(pg.get_by_text('PAID', exact=True)).to_be_visible(); log('return submitted and paid')
    pg.goto(BASE+'/dashboard/returns/edinburgh/2026-Q4', wait_until='networkidle')
    expect(pg.get_by_text('Quarter in progress')).to_be_visible()
    # Oct-Dec: airbnb Oct14 (512.40), Oct22 (318), Nov12 (896, 7 nights -> 5/7), Dec27 booked 2025 -> exempt; bcom Oct8 345, Nov20 390
    expect(pg.get_by_text('Left out of the levy', exact=False)).to_be_visible(); log('Q4 return in progress')
    # 9 deadlines
    pg.goto(BASE+'/dashboard/deadlines', wait_until='networkidle')
    expect(pg.get_by_text('Renew the licence for Leith Flat')).to_be_visible(); log('licence renewal alert')
    # 10 MTD expense
    pg.goto(BASE+'/dashboard/mtd', wait_until='networkidle')
    pg.fill('#exp-desc','Deep clean'); pg.fill('#exp-amount','120')
    pg.get_by_role('button', name='Add expense').click()
    expect(pg.get_by_role('cell', name='Deep clean')).to_be_visible(); log('expense added')
    # 11 settings: change password
    pg.goto(BASE+'/dashboard/settings', wait_until='networkidle')
    pg.fill('#current','correct-horse-9'); pg.fill('#next','new-password-42')
    pg.get_by_role('button', name='Change password').click()
    expect(pg.get_by_text('Password changed', exact=False)).to_be_visible(); log('password changed')
    pg.goto(BASE+'/dashboard', wait_until='networkidle'); expect(pg.get_by_text('Good ', exact=False).first).to_be_visible(); log('still signed in after password change')
    # 12 sign out / in
    pg.get_by_role('button', name='Sign out').click(); pg.wait_for_url(BASE+'/')
    pg.goto(BASE+'/dashboard', wait_until='networkidle'); pg.wait_for_url(re.compile(r'/login'))
    pg.fill('#email',email); pg.fill('#password','correct-horse-9'); pg.click('button[type=submit]')
    expect(pg.get_by_text("don't match an account", exact=False)).to_be_visible()
    pg.fill('#password','new-password-42'); pg.click('button[type=submit]')
    pg.wait_for_url(re.compile(r'/dashboard$')); log('sign out / sign in with new password')
    # 13 isolation: new user can't see first user's property
    ctx2=b.new_context(); p2=ctx2.new_page(); p2.set_default_timeout(90000)
    p2.goto(BASE+'/signup'); p2.fill('#name','Other'); p2.fill('#email','other'+email); p2.fill('#password','another-pass-1'); p2.click('button[type=submit]')
    p2.wait_for_url(re.compile(r'/properties/new'))
    r=p2.goto(prop_url); assert r.status==404, r.status
    expect(p2.get_by_text("We can't find that page")).to_be_visible(); log('other user gets 404')
    r=p2.goto(BASE+'/dashboard/returns/edinburgh/2026-Q3'); assert r.status==404, r.status; log('other user cannot open return')
    # 14 waitlist on landing
    p3=ctx2.new_page(); p3.goto(BASE+'/', wait_until='networkidle'); p3.fill('#wl-email','lead'+email); p3.fill('#wl-area','Inverness')
    p3.get_by_role('button', name='Keep me posted').click(); expect(p3.get_by_text("you're on the list", exact=False)).to_be_visible(); log('waitlist')
    b.close()
    print('Browser errors:', errors or 'none')
    sys.exit(1 if errors else 0)

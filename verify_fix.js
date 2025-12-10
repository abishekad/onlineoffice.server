
const BASE_URL = 'http://localhost:4000';

async function testCheckInFlow() {
    try {
        console.log('--- Starting Verification Test ---');

        // 1. Login
        console.log('1. Logging in...');
        const loginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'abishekyy001@gmail.com',
                password: 'Abishek09'
            })
        });

        if (!loginRes.ok) {
            throw new Error(`Login failed: ${loginRes.statusText}`);
        }

        const { token, user } = await loginRes.json();
        console.log('   Login successful. User:', user.name);

        const headers = {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        };

        // 2. Check current status
        console.log('2. Checking current status...');
        const summaryRes = await fetch(`${BASE_URL}/attendance/summary`, { headers });
        const summary = await summaryRes.json();

        // Find open entry
        const openEntry = summary.find(e => !e.clockOut);

        if (openEntry) {
            console.log('   User is currently checked in. Checking out first...');
            const checkOutRes = await fetch(`${BASE_URL}/attendance/check-out`, {
                method: 'POST',
                headers
            });
            if (!checkOutRes.ok) throw new Error('Failed to clean up existing session');
            console.log('   Cleaned up existing session.');
        } else {
            console.log('   User is currently checked out.');
        }

        // 3. Perform Check In
        console.log('3. Performing Check In...');
        const checkInRes = await fetch(`${BASE_URL}/attendance/check-in`, {
            method: 'POST',
            headers
        });

        if (!checkInRes.ok) {
            const err = await checkInRes.json();
            throw new Error(`Check-in failed: ${err.message}`);
        }

        const checkInData = await checkInRes.json();
        console.log('   Check-in response:', checkInData);

        if (checkInData.clockOut !== null) {
            throw new Error('New check-in entry has a clockOut time!');
        }
        console.log('   SUCCESS: Check-in successful.');

        // 4. Verify State Persisted
        console.log('4. Verifying state persistence...');
        const verifyRes = await fetch(`${BASE_URL}/attendance/summary`, { headers });
        const verifySummary = await verifyRes.json();
        const verifiedEntry = verifySummary.find(e => e.id === checkInData.id);

        if (!verifiedEntry) throw new Error('New entry not found in summary!');
        if (verifiedEntry.clockOut) throw new Error('Persisted entry has clockOut time!');
        console.log('   SUCCESS: State persisted correctly.');

        // 5. Perform Check Out
        console.log('5. Performing Check Out...');
        const checkOutRes = await fetch(`${BASE_URL}/attendance/check-out`, {
            method: 'POST',
            headers
        });

        if (!checkOutRes.ok) {
            const err = await checkOutRes.json();
            throw new Error(`Check-out failed: ${err.message}`);
        }
        console.log('   SUCCESS: Check-out successful.');

        console.log('--- Verification Complete: All systems nominal ---');

    } catch (error) {
        console.error('!!! TEST FAILED !!!');
        console.error(error);
        process.exit(1);
    }
}

testCheckInFlow();

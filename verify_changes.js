// import fetch from 'node-fetch'; // Using native fetch

const BASE_URL = 'http://localhost:4000';

import fs from 'fs';
const LOG_FILE = 'verification_results.txt';
function log(msg) {
    console.log(msg);
    fs.appendFileSync(LOG_FILE, msg + '\n');
}

async function test() {
    try {
        fs.writeFileSync(LOG_FILE, '--- Starting Verification ---\n');
        log('--- Starting Verification ---');

        // 1. Register new user
        const email = `testuser_${Date.now()}@example.com`;
        log(`\n1. Registering user: ${email}`);
        const regRes = await fetch(`${BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Test User', email, password: 'password123', role: 'employee' })
        });
        const regData = await regRes.json();
        log('Registration Response: ' + JSON.stringify(regData));

        if (regRes.status !== 200 || !regData.message.includes('wait for HR approval')) {
            log('FAILED: Registration did not require approval');
            return;
        }

        // 2. Try to login (should fail)
        log('\n2. Attempting login (should fail)...');
        const loginFailRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'password123' })
        });
        const loginFailData = await loginFailRes.json();
        log('Login Fail Response: ' + JSON.stringify(loginFailData));

        if (loginFailRes.status !== 403) {
            log('FAILED: Login should have been forbidden');
            return;
        }

        // 3. Login as Admin (HR)
        log('\n3. Logging in as Admin...');
        const adminLoginRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'admin@gmail.com', password: 'admin123' })
        });
        const adminData = await adminLoginRes.json();
        log('Admin Login Data: ' + JSON.stringify(adminData));
        const adminToken = adminData.token;
        log('Admin Login Success. Token: ' + adminToken);

        // 4. Approve User
        log('\n4. Approving user...');
        const usersRes = await fetch(`${BASE_URL}/users`, {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        const users = await usersRes.json();

        if (!Array.isArray(users)) {
            log('FAILED: /users did not return an array. Got: ' + JSON.stringify(users));
            return;
        }

        const newUser = users.find(u => u.email === email);

        if (!newUser) {
            log('FAILED: Could not find registered user');
            return;
        }

        const approveRes = await fetch(`${BASE_URL}/users/${newUser.id}/approve`, {
            method: 'PATCH',
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        log('Approve Response: ' + JSON.stringify(await approveRes.json()));

        // 5. Login as User (should success)
        log('\n5. Logging in as User (should success)...');
        const loginSuccessRes = await fetch(`${BASE_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'password123' })
        });
        const userData = await loginSuccessRes.json();
        const userToken = userData.token;
        log('User Login Success');

        // 6. Check In 1
        log('\n6. Check In 1...');
        const checkIn1 = await fetch(`${BASE_URL}/attendance/check-in`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        log('Check In 1 Response: ' + JSON.stringify(await checkIn1.json()));

        // 7. Check Out 1
        log('\n7. Check Out 1...');
        const checkOut1 = await fetch(`${BASE_URL}/attendance/check-out`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        log('Check Out 1 Response: ' + JSON.stringify(await checkOut1.json()));

        // 8. Check In 2 (Same Day)
        log('\n8. Check In 2 (Same Day)...');
        const checkIn2 = await fetch(`${BASE_URL}/attendance/check-in`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${userToken}` }
        });
        log('Check In 2 Response: ' + JSON.stringify(await checkIn2.json()));

        log('\n--- Verification Complete ---');
    } catch (error) {
        log('TEST FAILED WITH ERROR: ' + error);
    }
}

test();

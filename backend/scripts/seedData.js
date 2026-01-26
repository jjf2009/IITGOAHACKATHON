import 'dotenv/config';
import bcrypt from 'bcryptjs';
import db from '../src/db/index.js';
import { users, issues, issueStatusHistory, announcements, lostFound } from '../src/db/schema/index.js';

const seedData = async () => {
    try {
        console.log('🌱 Starting to seed data...');

        // Clear existing data
        await db.delete(issueStatusHistory);
        await db.delete(issues);
        await db.delete(announcements);
        await db.delete(lostFound);
        await db.delete(users);
        console.log('✓ Cleared existing data');

        // Hash password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('password123', salt);

        // Create demo users
        const [management] = await db.insert(users).values({
            name: 'Admin Manager',
            email: 'admin@hostel.com',
            password: hashedPassword,
            role: 'management',
            hostelName: 'Hostel A',
            blockWing: 'Admin',
            roomNumber: 'Office',
            phone: '9876543210'
        }).returning();

        const [caretaker1] = await db.insert(users).values({
            name: 'John Caretaker',
            email: 'john@hostel.com',
            password: hashedPassword,
            role: 'caretaker',
            hostelName: 'Hostel A',
            blockWing: 'Block 1',
            roomNumber: 'Staff',
            phone: '9876543211'
        }).returning();

        const [caretaker2] = await db.insert(users).values({
            name: 'Mary Caretaker',
            email: 'mary@hostel.com',
            password: hashedPassword,
            role: 'caretaker',
            hostelName: 'Hostel B',
            blockWing: 'Block 1',
            roomNumber: 'Staff',
            phone: '9876543212'
        }).returning();

        const [student1] = await db.insert(users).values({
            name: 'Alice Student',
            email: 'alice@student.com',
            password: hashedPassword,
            role: 'student',
            hostelName: 'Hostel A',
            blockWing: 'Block 1',
            roomNumber: '101',
            phone: '9876543213'
        }).returning();

        const [student2] = await db.insert(users).values({
            name: 'Bob Student',
            email: 'bob@student.com',
            password: hashedPassword,
            role: 'student',
            hostelName: 'Hostel A',
            blockWing: 'Block 2',
            roomNumber: '205',
            phone: '9876543214'
        }).returning();

        const [student3] = await db.insert(users).values({
            name: 'Charlie Student',
            email: 'charlie@student.com',
            password: hashedPassword,
            role: 'student',
            hostelName: 'Hostel B',
            blockWing: 'Block 1',
            roomNumber: '103',
            phone: '9876543215'
        }).returning();

        console.log('✓ Created demo users');

        // Create demo issues
        const issue1 = await db.insert(issues).values({
            reportedBy: student1.id,
            title: 'Water leakage in bathroom',
            description: 'Continuous water dripping from shower pipe. The floor is always wet and slippery.',
            category: 'plumbing',
            priority: 'high',
            status: 'assigned',
            hostel: 'Hostel A',
            block: 'Block 1',
            room: '101',
            location: 'Bathroom',
            assignedTo: caretaker1.id
        }).returning();

        await db.insert(issueStatusHistory).values([
            { issueId: issue1[0].id, status: 'reported', changedBy: student1.id, remarks: 'Issue reported' },
            { issueId: issue1[0].id, status: 'assigned', changedBy: management.id, remarks: 'Assigned to John' }
        ]);

        const issue2 = await db.insert(issues).values({
            reportedBy: student2.id,
            title: 'Fan not working',
            description: 'Ceiling fan stopped working suddenly. Makes humming noise but blades dont rotate.',
            category: 'electrical',
            priority: 'medium',
            status: 'in-progress',
            hostel: 'Hostel A',
            block: 'Block 2',
            room: '205',
            location: 'Main room',
            assignedTo: caretaker1.id
        }).returning();

        await db.insert(issues).values({
            reportedBy: student1.id,
            title: 'WiFi connection issues',
            description: 'Internet keeps disconnecting every few minutes. Very slow speeds when connected.',
            category: 'internet',
            priority: 'high',
            status: 'reported',
            hostel: 'Hostel A',
            block: 'Block 1',
            room: '101'
        });

        await db.insert(issues).values({
            reportedBy: student3.id,
            title: 'Broken chair',
            description: 'Study chair leg is broken. Cannot sit properly.',
            category: 'furniture',
            priority: 'low',
            status: 'resolved',
            hostel: 'Hostel B',
            block: 'Block 1',
            room: '103',
            assignedTo: caretaker2.id,
            resolvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
        });

        await db.insert(issues).values({
            reportedBy: student2.id,
            title: 'Corridor lights not working',
            description: 'Multiple lights in the corridor are off. Very dark at night.',
            category: 'electrical',
            priority: 'medium',
            status: 'reported',
            hostel: 'Hostel A',
            block: 'Block 2',
            location: 'Second floor corridor'
        });

        await db.insert(issues).values({
            reportedBy: student3.id,
            title: 'Bathroom drain clogged',
            description: 'Water not draining properly in bathroom. Standing water for hours.',
            category: 'plumbing',
            priority: 'high',
            status: 'assigned',
            hostel: 'Hostel B',
            block: 'Block 1',
            room: '103',
            assignedTo: caretaker2.id
        });

        await db.insert(issues).values({
            reportedBy: student1.id,
            title: 'Mess area needs cleaning',
            description: 'Tables are dirty and floor has food particles. Needs immediate attention.',
            category: 'cleanliness',
            priority: 'medium',
            status: 'closed',
            hostel: 'Hostel A',
            location: 'Mess Hall',
            resolvedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
        });

        console.log('✓ Created demo issues');

        // Create demo announcements
        await db.insert(announcements).values([
            {
                title: 'Scheduled Water Supply Interruption',
                content: 'Water supply will be interrupted on Monday from 10 AM to 2 PM due to tank cleaning.',
                category: 'water',
                priority: 'high',
                targetHostels: ['Hostel A', 'Hostel B'],
                targetRoles: ['student', 'caretaker', 'management'],
                createdBy: management.id
            },
            {
                title: 'Pest Control Drive',
                content: 'Pest control will be conducted this weekend. Please keep your rooms accessible.',
                category: 'pest-control',
                priority: 'medium',
                targetHostels: [],
                targetRoles: ['student', 'caretaker', 'management'],
                createdBy: management.id
            },
            {
                title: 'Internet Maintenance',
                content: 'Network maintenance scheduled for Friday night 11 PM to Saturday 6 AM.',
                category: 'maintenance',
                priority: 'medium',
                targetHostels: ['Hostel A'],
                targetRoles: ['student'],
                createdBy: management.id
            }
        ]);

        console.log('✓ Created demo announcements');

        // Create demo lost & found items
        await db.insert(lostFound).values([
            {
                reportedBy: student1.id,
                type: 'lost',
                itemName: 'Blue Backpack',
                description: 'Navy blue backpack with laptop inside. Has a keychain attached.',
                category: 'accessories',
                location: 'Library',
                hostel: 'Hostel A',
                dateLostFound: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000)
            },
            {
                reportedBy: student2.id,
                type: 'found',
                itemName: 'Silver Watch',
                description: 'Analog silver watch found near mess hall. Brand: Titan',
                category: 'accessories',
                location: 'Mess Hall',
                hostel: 'Hostel A',
                dateLostFound: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000)
            },
            {
                reportedBy: student3.id,
                type: 'lost',
                itemName: 'ID Card',
                description: 'Lost my student ID card somewhere in Hostel B',
                category: 'documents',
                location: 'Hostel B premises',
                hostel: 'Hostel B'
            }
        ]);

        console.log('✓ Created demo lost & found items');

        console.log('\n✅ Demo data seeded successfully!');
        console.log('\n📝 Login credentials:');
        console.log('   Management: admin@hostel.com / password123');
        console.log('   Caretaker:  john@hostel.com / password123');
        console.log('   Student:    alice@student.com / password123');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding data:', error);
        process.exit(1);
    }
};

seedData();

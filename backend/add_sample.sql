-- First, check if we have any materials
DO $$
DECLARE
    material_exists boolean;
    material_rec record;
BEGIN
    -- Check if there are any materials
    SELECT EXISTS (SELECT 1 FROM materials LIMIT 1) INTO material_exists;
    
    IF NOT material_exists THEN
        -- Create sample materials
        INSERT INTO materials (sr_no, customer_name, material_description, serial_no, status) VALUES
            (1, 'Tech Corp', 'Dell Laptop', 'DL001', 'pending'),
            (2, 'BP Exploration', 'HP Printer', 'HP002', 'pending'),
            (3, 'Birlasoft', 'Cisco Router', 'CR003', 'received'),
            (4, 'Tata Tech', 'Apple MacBook', 'AM004', 'pending'),
            (5, 'Capgemini', 'Lenovo ThinkPad', 'LT005', 'pending');
        RAISE NOTICE 'Created sample materials';
    END IF;
    
    -- Add some deleted items
    FOR material_rec IN 
        SELECT id, customer_name, material_description, serial_no 
        FROM materials 
        WHERE is_deleted = false 
        LIMIT 2
    LOOP
        -- Soft delete
        UPDATE materials 
        SET is_deleted = true, 
            deleted_at = NOW(), 
            deleted_by = 1 
        WHERE id = material_rec.id;
        
        -- Add to deleted_materials table
        INSERT INTO deleted_materials (original_id, material_data, deleted_by, deleted_at)
        VALUES (
            material_rec.id, 
            jsonb_build_object(
                'id', material_rec.id,
                'customer_name', material_rec.customer_name,
                'material_description', material_rec.material_description,
                'serial_no', material_rec.serial_no
            ), 
            1, 
            NOW()
        );
        
        RAISE NOTICE 'Deleted: %', material_rec.material_description;
    END LOOP;
    
    -- Add sample activity logs
    INSERT INTO activity_logs (action, username, details, created_at) VALUES
        ('MATERIAL_CREATED', 'admin', '{"material": "Dell Laptop"}', NOW() - INTERVAL '1 day'),
        ('MATERIAL_UPDATED', 'admin', '{"material": "HP Printer"}', NOW() - INTERVAL '2 days'),
        ('MATERIAL_DELETED', 'admin', '{"material": "Old Stock"}', NOW() - INTERVAL '3 days'),
        ('MATERIAL_RECEIVED', 'john_engineer', '{"material": "Test Equipment"}', NOW() - INTERVAL '4 days'),
        ('USER_CREATED', 'admin', '{"user": "testuser"}', NOW() - INTERVAL '5 days'),
        ('MATERIAL_CREATED', 'admin', '{"material": "Cisco Router"}', NOW() - INTERVAL '6 days'),
        ('MATERIAL_UPDATED', 'jane_engineer', '{"material": "Apple MacBook"}', NOW() - INTERVAL '7 days'),
        ('MATERIAL_DELETED', 'admin', '{"material": "Lenovo ThinkPad"}', NOW() - INTERVAL '8 days'),
        ('MATERIAL_RECEIVED', 'admin', '{"material": "Dell Monitor"}', NOW() - INTERVAL '9 days'),
        ('EXCEL_IMPORT', 'admin', '{"imported": 10, "skipped": 2}', NOW() - INTERVAL '10 days');
    
    RAISE NOTICE 'Added sample activity logs';
    
END $$;

-- Show results
SELECT '=== SUMMARY ===' as info;
SELECT 'Deleted Materials' as type, COUNT(*) as count FROM materials WHERE is_deleted = true;
SELECT 'Deleted Materials Table' as type, COUNT(*) as count FROM deleted_materials;
SELECT 'Activity Logs' as type, COUNT(*) as count FROM activity_logs;

-- Show sample deleted items
SELECT '=== Sample Deleted Items ===' as info;
SELECT 
    dm.id,
    dm.material_data->>'material_description' as material,
    dm.material_data->>'customer_name' as customer,
    dm.deleted_at
FROM deleted_materials dm
LIMIT 3;

-- Show sample audit logs
SELECT '=== Sample Audit Logs ===' as info;
SELECT 
    id,
    action,
    username,
    created_at
FROM activity_logs
ORDER BY created_at DESC
LIMIT 5;

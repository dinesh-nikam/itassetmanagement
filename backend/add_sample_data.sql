-- Add sample deleted materials
DO $$
DECLARE
    material_record RECORD;
BEGIN
    -- Check if we have any deleted materials
    IF (SELECT COUNT(*) FROM materials WHERE is_deleted = true) = 0 THEN
        -- Get some materials to delete
        FOR material_record IN 
            SELECT id, customer_name, material_description, serial_no 
            FROM materials 
            WHERE is_deleted = false 
            LIMIT 3
        LOOP
            -- Soft delete the material
            UPDATE materials 
            SET is_deleted = true, deleted_at = NOW(), deleted_by = 1 
            WHERE id = material_record.id;
            
            -- Add to deleted_materials table
            INSERT INTO deleted_materials (original_id, material_data, deleted_by, deleted_at)
            VALUES (material_record.id, row_to_json(material_record), 1, NOW());
            
            RAISE NOTICE 'Deleted: %', material_record.material_description;
        END LOOP;
    END IF;
END $$;

-- Add sample activity logs
DO $$
BEGIN
    IF (SELECT COUNT(*) FROM activity_logs) = 0 THEN
        INSERT INTO activity_logs (action, username, details, created_at) VALUES
            ('MATERIAL_CREATED', 'admin', '{"material": "Dell Laptop"}', NOW() - INTERVAL '1 day'),
            ('MATERIAL_UPDATED', 'admin', '{"material": "HP Printer"}', NOW() - INTERVAL '2 days'),
            ('MATERIAL_DELETED', 'admin', '{"material": "Old Stock"}', NOW() - INTERVAL '3 days'),
            ('MATERIAL_RECEIVED', 'john_engineer', '{"material": "Test Equipment"}', NOW() - INTERVAL '4 days'),
            ('USER_CREATED', 'admin', '{"user": "testuser"}', NOW() - INTERVAL '5 days');
    END IF;
END $$;

-- Show results
SELECT 'Deleted Materials Count' as type, COUNT(*) as count FROM materials WHERE is_deleted = true
UNION ALL
SELECT 'Activity Logs Count', COUNT(*) FROM activity_logs;

# EC2 Security Group Fix Guide

## Problem: Connection Timeout to EC2 Instance

Your error shows: `ssh: connect to host 13.53.129.42 port 22: Connection timed out`

This is almost always a **Security Group** configuration issue.

## Quick Fix Steps

### Step 1: Check Your EC2 Instance Status

1. **Go to AWS Console**
   - Navigate to: https://console.aws.amazon.com/ec2/
   - Click on "Instances (running)"

2. **Verify Instance State**
   - Your instance should show "running" status
   - Check "Status check" - should be "2/2 checks passed"

### Step 2: Fix Security Group (Most Common Issue)

1. **Find Your Security Group**
   - In EC2 Console, click on your instance
   - Look for "Security" tab
   - Note the Security Group name (e.g., "launch-wizard-1")

2. **Edit Security Group Rules**
   - Click on the Security Group name
   - Click "Edit inbound rules"
   - Click "Add rule"

3. **Add SSH Rule**
   ```
   Type: SSH
   Protocol: TCP
   Port range: 22
   Source: My IP (recommended) OR 0.0.0.0/0 (anywhere - less secure)
   Description: SSH access
   ```

4. **Save Rules**
   - Click "Save rules"

### Step 3: Alternative - Create New Security Group

If the above doesn't work, create a new security group:

1. **Create Security Group**
   - Go to EC2 Console > Security Groups
   - Click "Create security group"
   - Name: `pramtech-voting-sg`
   - Description: `Security group for PramTech voting system`

2. **Add Inbound Rules**
   ```
   Rule 1:
   - Type: SSH
   - Port: 22
   - Source: My IP
   
   Rule 2:
   - Type: HTTP
   - Port: 80
   - Source: 0.0.0.0/0
   
   Rule 3:
   - Type: HTTPS
   - Port: 443
   - Source: 0.0.0.0/0
   
   Rule 4:
   - Type: Custom TCP
   - Port: 5000
   - Source: 0.0.0.0/0
   
   Rule 5:
   - Type: Custom TCP
   - Port: 8081
   - Source: 0.0.0.0/0
   ```

3. **Attach to Instance**
   - Go back to your EC2 instance
   - Click "Actions" > "Security" > "Change security groups"
   - Add the new security group
   - Remove the old one if needed

### Step 4: Test Connection

After fixing the security group, test the connection:

```bash
# Test basic connectivity
ping 13.53.129.42

# Test SSH connection
ssh -i "your-key.pem" ubuntu@13.53.129.42
```

## Common Issues and Solutions

### Issue 1: Instance in Private Subnet
**Symptoms**: Instance has private IP only
**Solution**: 
- Move instance to public subnet, OR
- Use AWS Systems Manager Session Manager for access

### Issue 2: Wrong Key Pair
**Symptoms**: Connection refused or permission denied
**Solution**:
- Verify you're using the correct .pem file
- Check key file permissions: `chmod 400 your-key.pem`

### Issue 3: Instance Not Fully Booted
**Symptoms**: Connection timeout even with correct security group
**Solution**:
- Wait 2-3 minutes after instance start
- Check instance status checks

### Issue 4: Network ACLs Blocking
**Symptoms**: Security group correct but still timeout
**Solution**:
- Go to VPC Console > Network ACLs
- Check if default NACL allows port 22

## Quick Test Commands

Run these commands to test your connection:

```bash
# 1. Test basic connectivity
ping 13.53.129.42

# 2. Test port 22
telnet 13.53.129.42 22

# 3. Test SSH with verbose output
ssh -v -i "your-key.pem" ubuntu@13.53.129.42

# 4. Test with different timeout
ssh -o ConnectTimeout=30 -i "your-key.pem" ubuntu@13.53.129.42
```

## Security Best Practices

### For Development (Less Secure)
```
SSH: 0.0.0.0/0 (anywhere)
HTTP: 0.0.0.0/0
HTTPS: 0.0.0.0/0
```

### For Production (More Secure)
```
SSH: Your IP only
HTTP: 0.0.0.0/0
HTTPS: 0.0.0.0/0
```

## Next Steps After Fix

Once you can connect:

1. **Run the troubleshooting script**:
   ```bash
   chmod +x ec2-troubleshooting.sh
   ./ec2-troubleshooting.sh
   ```

2. **Set up your development environment**:
   ```bash
   chmod +x quick-ec2-setup.sh
   ./quick-ec2-setup.sh
   ```

3. **Deploy your application**:
   ```bash
   # Upload project
   ./upload-to-ec2.sh ./
   
   # Set up MySQL and deploy
   ssh pramtech-ec2
   cd pramtechvotify
   chmod +x setup-mysql-ec2.sh
   ./setup-mysql-ec2.sh
   chmod +x aws-deploy-mysql.sh
   ./aws-deploy-mysql.sh
   ```

## Still Having Issues?

If the security group fix doesn't work:

1. **Check AWS Status**: https://status.aws.amazon.com/
2. **Verify Region**: Make sure you're in the correct AWS region
3. **Check Instance Type**: Ensure your instance type supports SSH
4. **Contact AWS Support**: If you have a support plan

The most common cause is security group configuration - fix that first! 
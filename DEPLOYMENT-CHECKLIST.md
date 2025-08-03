# AWS EC2 Deployment Checklist

## Pre-Deployment
- [ ] AWS account created and active
- [ ] EC2 instance launched (Ubuntu 22.04 LTS recommended)
- [ ] Security group configured with required ports (22, 80, 443, 5000, 8081)
- [ ] SSH key pair created and downloaded
- [ ] Domain name purchased (optional, for SSL)

## Instance Setup
- [ ] Connected to EC2 instance via SSH
- [ ] System updated (`sudo apt update && sudo apt upgrade -y`)
- [ ] Repository cloned to instance
- [ ] Navigated to project directory

## Deployment
- [ ] Made deployment script executable (`chmod +x quick-deploy.sh`)
- [ ] Ran deployment script (`./quick-deploy.sh`)
- [ ] Docker and Docker Compose installed successfully
- [ ] All services built and started
- [ ] Auto-startup service configured
- [ ] Firewall configured

## Verification
- [ ] All containers running (`docker-compose ps`)
- [ ] Services responding to health checks (`./monitor.sh`)
- [ ] Frontend accessible at `http://your-ec2-ip`
- [ ] Python API accessible at `http://your-ec2-ip:5000`
- [ ] Java Services accessible at `http://your-ec2-ip:8081/api/v2`

## Security (IMPORTANT)
- [ ] Changed default passwords in `.env` file
- [ ] Updated Oracle database passwords
- [ ] Configured firewall rules appropriately
- [ ] Set up SSL certificate (if using domain)
- [ ] Enabled automatic security updates

## Monitoring & Maintenance
- [ ] Set up monitoring script (`./monitor.sh`)
- [ ] Created backup strategy
- [ ] Configured log rotation
- [ ] Set up automated backups (crontab)
- [ ] Documented access procedures

## Optional Enhancements
- [ ] Domain name configured
- [ ] SSL certificate installed
- [ ] Load balancer configured
- [ ] CloudWatch monitoring set up
- [ ] RDS database migration (for production)

## Post-Deployment Testing
- [ ] User registration/login works
- [ ] Voting functionality works
- [ ] Admin panel accessible
- [ ] Database operations working
- [ ] Performance acceptable under load

## Documentation
- [ ] Deployment procedures documented
- [ ] Access credentials secured
- [ ] Team members informed
- [ ] Support procedures established
- [ ] Disaster recovery plan created

---

## Quick Commands Reference

```bash
# Check status
./monitor.sh

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Restart services
docker-compose restart

# Update application
git pull && docker-compose build --no-cache && docker-compose up -d

# Create backup
./backup.sh

# Check system resources
htop
df -h
free -h
```

## Emergency Contacts
- AWS Support: https://aws.amazon.com/support/
- Docker Documentation: https://docs.docker.com/
- Project Repository: [Your GitHub URL]

---

**Remember**: Always test your deployment thoroughly before going live with production data! 
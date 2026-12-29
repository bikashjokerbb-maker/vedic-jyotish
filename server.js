require('dotenv').config();
const express = require('express');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'orders.json');
const UPI_ID = process.env.UPI_ID || 'bikashjoker.bb@oksbi';
const UPI_NAME = process.env.UPI_NAME || 'Jyotir Astrology';
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.NOTIFY_EMAIL,
    pass: process.env.NOTIFY_EMAIL_APP_PASSWORD
  }
});
const services = {
 kundli:{name:'Complete Kundli Reading',amount:99900},
 career:{name:'Career & Profession Report',amount:99900},
 marriage:{name:'Marriage Yog Report',amount:99900},
 jobbusiness:{name:'Job or Business Guidance',amount:99900},
 lifepath:{name:'Premium Life Path Report',amount:99900},
   prashna:{name:'Prashna Kundli - Yes / No',amount:36000},
  aquamarine:{name:"Cat's Eye Aquamarine (Beruj Lehsuiya) - 6.25 carats",amount:1800000},
  emerald:{name:'Natural Brazilian Emerald (Panna) - 6.25 carats',amount:3200000},
  pukhraj:{name:'Yellow Sapphire (Pukhraj) - 4 carats',amount:4600000},
  neelam:{name:'Natural Blue Sapphire - 6.5 carats',amount:3200000},
  manik:{name:'Mozambique Ruby (Manik) - 4.6 carats',amount:2300000},
  moti:{name:'Pearl (Moti) - 6 carats',amount:1200000},
  moonga:{name:'Red Coral (Moonga) - 5 carats',amount:1250000},
  opal:{name:'Australian Opal - 6.99 carats',amount:13900000},
  gomed:{name:'Hessonite (Gomed) - 8.6 carats',amount:950000},
  lehsunia:{name:"Cat's Eye (Lehsunia) - 6 carats",amount:210000},
audio30:{name:'Audio Consultation - 30 Minutes',amount:149900},
audio60:{name:'Audio Consultation - 60 Minutes',amount:249900},
video30:{name:'Video Consultation - 30 Minutes',amount:199900},
video60:{name:'Video Consultation - 60 Minutes',amount:349900}};
function readOrders(){try{return JSON.parse(fs.readFileSync(DATA_FILE,'utf8'));}catch{return [];}}
function writeOrders(rows){fs.writeFileSync(DATA_FILE,JSON.stringify(rows,null,2));}
function makeId(){return 'AST-'+new Date().toISOString().slice(0,10).replace(/-/g,'')+'-'+crypto.randomBytes(3).toString('hex').toUpperCase();}
app.use(express.json());
app.use(express.static(path.join(__dirname,'public')));
app.post('/api/create-order',(req,res)=>{
 try{
  const {serviceId,customer,question,birthDetails}=req.body||{},service=services[serviceId];
  if(!service)return res.status(400).json({error:'Please select a valid service.'});
  if(!customer?.name?.trim()||!customer?.email?.trim()||!customer?.phone?.trim())return res.status(400).json({error:'Name, email and phone are required.'});
  let birth={};
if(!['aquamarine','emerald','pukhraj','neelam','manik','moti','moonga','opal','gomed','lehsunia'].includes(serviceId)){
 if(!birthDetails?.dob?.trim() ||
    !birthDetails?.birthTime?.trim() ||
    !birthDetails?.birthPlace?.trim()){
  return res.status(400).json({
   error:'Date of birth, exact birth time and birthplace are required.'
  });
 }
 birth={
  dob:birthDetails.dob.trim(),
  birthTime:birthDetails.birthTime.trim(),
  birthPlace:birthDetails.birthPlace.trim()
 };
}
  const reference=makeId(),amount=service.amount/100;
  const row={reference,serviceId,service:service.name,amount,currency:'INR',customer:{name:customer.name.trim(),email:customer.email.trim(),phone:customer.phone.trim()},birthDetails:birth,question:serviceId==='prashna'?String(question||'').trim():'',status:'awaiting_payment',utr:'',createdAt:new Date().toISOString()};
  const rows=readOrders();rows.unshift(row);writeOrders(rows);
   fetch('https://api.resend.com/emails', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer ' + process.env.RESEND_API_KEY,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    from: 'Vedic Jyotish <onboarding@resend.dev>',
    to: [process.env.NOTIFY_EMAIL],
    subject: 'New Astrology Order - ' + row.reference,
    text: 'New order received!\n\nService: ' + row.service +
      '\nCustomer: ' + row.customer.name +
      '\nEmail: ' + row.customer.email +
      '\nPhone: ' + row.customer.phone +
      '\nDate of Birth: ' + (row.birthDetails?.dob || 'Not provided') +
'\nBirth Time: ' + (row.birthDetails?.birthTime || 'Not provided') +
'\nBirth Place: ' + (row.birthDetails?.birthPlace || 'Not provided') +'\nAmount: Rs. ' + row.amount +
      '\nOrder ID: ' + row.reference
  })
})
.then(async response => {
  if (!response.ok) {
    console.error('Resend email failed:', await response.text());
  }
})
.catch(err => console.error('Email notification failed:', err));
  const params=new URLSearchParams({pa:UPI_ID,pn:UPI_NAME,am:amount.toFixed(2),cu:'INR',tn:'Jyotir '+reference});
  res.json({reference,amount,currency:'INR',service:service.name,upiId:UPI_ID,upiLink:'upi://pay?'+params.toString()});
 }catch(e){console.error(e);res.status(500).json({error:'Could not create order. Please try again.'});}
});
app.post('/api/submit-payment',(req,res)=>{
 const {reference,utr}=req.body||{};
 if(!reference||!utr||String(utr).trim().length<6)return res.status(400).json({error:'Enter a valid UPI transaction ID / UTR.'});
 const rows=readOrders(),order=rows.find(x=>x.reference===reference);
 if(!order)return res.status(404).json({error:'Order not found. Please contact support with your order ID.'});
 if(order.utr)return res.status(409).json({error:'Payment details have already been submitted for this order.'});
 order.utr=String(utr).trim();order.status='payment_submitted_pending_verification';order.paymentSubmittedAt=new Date().toISOString();writeOrders(rows);
 res.json({success:true,reference,status:order.status});
});
app.get('/api/admin/orders',(req,res)=>{
 if(!process.env.ADMIN_KEY||req.headers['x-admin-key']!==process.env.ADMIN_KEY)return res.status(401).json({error:'Unauthorised'});
 res.json(readOrders());
});
app.post('/api/admin/orders/:reference/verify',(req,res)=>{
 if(!process.env.ADMIN_KEY||req.headers['x-admin-key']!==process.env.ADMIN_KEY)return res.status(401).json({error:'Unauthorised'});
 const rows=readOrders(),order=rows.find(x=>x.reference===req.params.reference);
 if(!order)return res.status(404).json({error:'Order not found.'});
 order.status=req.body?.paid===true?'paid_verified':'payment_rejected';order.verifiedAt=new Date().toISOString();writeOrders(rows);
 res.json({success:true,reference:order.reference,status:order.status});
});
app.get('*',(req,res)=>res.sendFile(path.join(__dirname,'public','index.html')));
app.listen(PORT,()=>console.log(`Astrology website running on port ${PORT}`));

const fs = require("fs");
const path = require("path");
const expensesFile = path.join(__dirname, "expenses.json");
/**  to read the parametar from the terminal it has 3 indexes in the array
 * command = add,delete,patch,list ,
 * description = for the name of expense ,
 * amount = for the amount of expense
 */
const ReadCommand = readCommand();
/**
 * now we have to read data from the database file is json file in our case the read data functions return data in array and 
 * sign it to the data const */
function readData() {
  if (!fs.existsSync(expensesFile)) {
    console.log("[]");

    return [];
  }
  let data = fs.readFileSync(expensesFile,"utf8");

  if( data === "" ){
    return data = [];
  }

  const array_of_data = JSON.parse(data);

  return array_of_data;
}
// the const which is have the data from functions and makes it work
const data = readData();

function readCommand() {
  const [command, ...body] = process.argv.slice(2);

  return [command, ...body];
}
/**
 * the function add data is to add the new expense to the database file so it takes command and it's values and takes 
 * the data from the file to upload it in the ram */
function addData(ReadCommand, data) {
  let id = 0;
  const date_time = new Date().toISOString()
  const date = date_time.slice(0,10)
  const time = date_time.slice(11,19)
  const data_to_push = ReadCommand.slice(1);
  const description = data_to_push[0];
  const amount = Number(data_to_push[1]);
  data.forEach((theId)=>{if(theId.id>id){id = theId.id}});
  id++;
  data.push({id,description,amount,date,time})
  return data;
}
/**function delete data is to delete an object of expense from the data base it works by taking id and delete the object of this id */
function deleteData(ReadCommand, data){
  const id_from_terminal = Number(ReadCommand[1]);
  if (!id_from_terminal) {
    console.log("Invalid Id");
    return data
  }
  let object_to_delete = data.filter((object) => {
    return object.id === id_from_terminal;
  }) 
  if(!object_to_delete.length) {
    console.log("invalid id") 
    return data
  }
  const result = data.filter((newArr)=>{
    return newArr !== object_to_delete[0];
  })
  return result
}
/**function update data is the same of delete but to change the value of properties instead of delete an object */
function updataData(ReadCommand,data) {
  //input
  const id_from_terminal = Number(ReadCommand[1])
  if(!id_from_terminal){
    console.log("invalid id");
    return data
  }
  const description = ReadCommand[2];
  if(!description || Number(description)){
    console.log("invalid description");
    return data;
  }
  const amount = Number(ReadCommand[3])
  if(!amount){
    console.log("invalid amount");
    return data
  }
  const object_to_update = data.find((object)=> object.id === id_from_terminal);

  if(!object_to_update){
    console.log("no data found");
    return data;
  }
  //process
  object_to_update.description = description;
  object_to_update.amount = amount;
  //output
  return data;
}
//list all expenses
function listData(data) {
  for (const list of data) {
    console.log(list.description,list.amount,list.date,list.time);
  }
}
/**summry fuction to summry the total of expenses by month */
function summry(ReadCommand,data) {
  //inputs
  if(ReadCommand[1]!==undefined){
  let total = 0;
  const month = Number(ReadCommand[1])
  if(month > 12 || month < 1){
    console.log("invalid month")
    return data;
  }
  //now we need expenses which is is equal the month 
  const arrayByMonth = data.filter((arr)=>{
    return Number(arr.date.slice(5,7)) === month
  })
  //process
  for (const element of arrayByMonth) {
    total += element.amount;
  }
  //output
  console.log(total);
  return total
  }
  else{
    let total = 0;
    for(element of data){
      total += Number(element.amount)
    }
    console.log(total);
    return total;
  }
}
/**function write data is to write the data updataed in the memory to wtite them in the data base file*/
function writeData(data) {
  const data_to_file = JSON.stringify(data, null, 2);

  fs.writeFileSync(expensesFile, data_to_file);
}
/**the switch  condition is to get any exact command the user want to use and redirect it to the right function*/
switch (ReadCommand[0]) {
  case "add": {
    try {
      addData(ReadCommand, data);
      writeData(data);
      console.log("expense added");
    } catch (error) {
      console.log(error);
    }
    break;
  }
  case "delete":{
    try {
      const deleted = deleteData(ReadCommand,data);
      writeData(deleted);
      console.log("expense deleted");
    } catch (error) {
      console.log(error);
    }
    break;
  }
  case "update":{
    try {
      updataData(ReadCommand,data);
      writeData(data);
      console.log("expense updated");
    } catch (error) {
      console.log(error);
    }
    break;
  }
  case "list":{
    listData(data)
    break;
  }
  case "summry":{
    summry(ReadCommand, data)
    break;
  }
}
